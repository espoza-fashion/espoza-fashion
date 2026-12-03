begin;

alter table private.variant_inventory_history
  add column if not exists stock_before integer,
  add column if not exists stock_after integer;

alter table public.product_variant_inventory add column if not exists restocked_until timestamptz;

create unique index variant_inventory_one_cancellation_per_option
  on private.variant_inventory_history(order_id, product_id, size, color)
  where reason = 'cancellation';

create function private.sync_variant_size_stock(p_product uuid, p_size text)
returns void language sql set search_path = ''
begin atomic
  with totals as (
    select sum(v.stock)::int as stock
    from public.product_variant_inventory v
    where v.product_id = p_product and v.size = p_size
      and (
        (v.color = '' and not exists (select 1 from public.product_colors c where c.product_id = v.product_id))
        or exists (select 1 from public.product_colors c where c.product_id = v.product_id and c.name = v.color)
      )
  )
  update public.product_sizes
  set stock = totals.stock
  from totals
  where product_id = p_product and size = p_size and totals.stock is not null;
end;
revoke all on function private.sync_variant_size_stock(uuid,text) from public, anon, authenticated;

create or replace function private.reserve_order_variants()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  item jsonb;
  product uuid;
  option_size text;
  option_color text;
  quantity integer;
  remaining integer;
begin
  if new.source is distinct from 'website' then return new; end if;
  for item in select value from jsonb_array_elements(new.items)
    order by value->>'product_id', value->>'size', value->>'color'
  loop
    product := (item->>'product_id')::uuid;
    option_size := coalesce(item->>'size', '');
    option_color := coalesce(item->>'color', '');

    quantity := (item->>'qty')::integer;
    if quantity is null or quantity <= 0 then
      raise exception using errcode = '22023', message = 'Invalid item quantity.';
    end if;
    perform 1 from public.product_sizes where product_id = product and size = option_size for update;
    if not exists (select 1 from public.product_variant_inventory where product_id = product and size = option_size) then
      select stock into remaining from public.product_sizes where product_id = product and size = option_size;
      if remaining is null then continue; end if;
      if remaining < quantity then
        raise exception using errcode = '22023', message = 'نفدت الكمية المتاحة لهذا المقاس.';
      end if;
      update public.product_sizes set stock = remaining - quantity where product_id = product and size = option_size;
      insert into private.variant_inventory_history(product_id,size,color,delta,reason,order_id,stock_before,stock_after)
      values (product,option_size,option_color,-quantity,'sale_size',new.id,remaining,remaining-quantity);
      continue;
    end if;
    update public.product_variant_inventory
    set stock = stock - quantity,
        restocked_until = case when stock = quantity then null else restocked_until end
    where product_id = product and size = option_size and color = option_color and stock >= quantity
    returning stock into remaining;
    if not found then
      raise exception using errcode = '22023', message = 'نفدت الكمية المتاحة لهذا اللون والمقاس.';
    end if;
    perform private.sync_variant_size_stock(product, option_size);
    insert into private.variant_inventory_history(product_id,size,color,delta,reason,order_id,stock_before,stock_after)
    values (product,option_size,option_color,-quantity,'sale',new.id,remaining+quantity,remaining);
  end loop;
  return new;
end;
$$;

create function private.restore_cancelled_variants()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  reservation record;
  restored integer;
begin
  if new.status is distinct from 'cancelled' or old.status = 'cancelled'
     or exists (select 1 from private.variant_inventory_history where order_id = new.id and reason = 'cancellation') then
    return new;
  end if;

  -- The order update already holds its row lock. Return exactly the quantities recorded at checkout.
  for reservation in
    select product_id, size, color, -sum(delta)::int as quantity, bool_or(reason = 'sale') as had_variant
    from private.variant_inventory_history
    where order_id = new.id and reason in ('sale','sale_size') and delta < 0
    group by product_id, size, color
    order by product_id, size, color
  loop
    perform 1 from public.product_sizes where product_id = reservation.product_id and size = reservation.size for update;
    update public.product_variant_inventory
    set stock = stock + reservation.quantity
    where product_id = reservation.product_id and size = reservation.size and color = reservation.color
    returning stock into restored;
    if found then
      perform private.sync_variant_size_stock(reservation.product_id,reservation.size);
    elsif not reservation.had_variant and not exists (
      select 1 from public.product_variant_inventory
      where product_id = reservation.product_id and size = reservation.size
    ) then
      update public.product_sizes set stock = stock + reservation.quantity
      where product_id = reservation.product_id and size = reservation.size and stock is not null
      returning stock into restored;
      if not found then
        raise exception using errcode = '22023', message = 'أعيدي المقاس إلى المخزون قبل إلغاء الطلب.';
      end if;
    else
      raise exception using errcode = '22023', message = 'أعيدي خيار المقاس واللون إلى المخزون قبل إلغاء الطلب.';
    end if;
    insert into private.variant_inventory_history(product_id,size,color,delta,reason,order_id,actor_id,stock_before,stock_after)
    values (reservation.product_id,reservation.size,reservation.color,reservation.quantity,'cancellation',new.id,auth.uid(),restored-reservation.quantity,restored);
  end loop;
  return new;
end;
$$;
revoke all on function private.restore_cancelled_variants() from public, anon, authenticated;
create trigger restore_cancelled_variants after update of status on public.orders
for each row when (old.status is distinct from new.status and new.status = 'cancelled')
execute function private.restore_cancelled_variants();

create function private.change_variant_stock(p_product uuid, p_size text, p_color text, p_expected integer, p_stock integer, p_badge boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  current_stock integer;
begin
  if not coalesce(private.is_admin(), false) then
    raise exception using errcode = '42501', message = 'Inventory administration is restricted.';
  end if;
  if p_stock is null or p_stock not between 0 and 100000 or p_expected is null then
    raise exception using errcode = '22023', message = 'Invalid inventory quantity.';
  end if;
  perform 1 from public.product_sizes where product_id = p_product and size = p_size for update;
  select stock into current_stock from public.product_variant_inventory
  where product_id = p_product and size = p_size and color = p_color
  for update;
  if current_stock is distinct from p_expected then
    raise exception using errcode = '40001', message = 'Stock changed. Reload the inventory before saving.';
  end if;

  update public.product_variant_inventory
  set stock = p_stock, restocked_until = case
    when p_stock = 0 then null
    when p_badge and p_stock > current_stock then clock_timestamp() + interval '7 days'
    else restocked_until end
  where product_id = p_product and size = p_size and color = p_color;

  if p_stock <> current_stock then
    perform private.sync_variant_size_stock(p_product,p_size);
    insert into private.variant_inventory_history(product_id,size,color,delta,reason,actor_id,stock_before,stock_after)
    values (p_product,p_size,p_color,p_stock-current_stock,case when current_stock=0 then 'restock' else 'adjustment' end,auth.uid(),current_stock,p_stock);
  end if;
end;
$$;

create function public.espoza_change_variant_stock(p_product uuid, p_size text, p_color text, p_expected integer, p_stock integer, p_badge boolean)
returns void language sql security invoker set search_path = ''
begin atomic
  select private.change_variant_stock(p_product,p_size,p_color,p_expected,p_stock,p_badge);
end;
revoke all on function private.change_variant_stock(uuid,text,text,integer,integer,boolean),
  public.espoza_change_variant_stock(uuid,text,text,integer,integer,boolean) from public, anon, authenticated;
grant execute on function private.change_variant_stock(uuid,text,text,integer,integer,boolean),
  public.espoza_change_variant_stock(uuid,text,text,integer,integer,boolean) to authenticated;

create function public.espoza_restock_empty_variants(p_options jsonb, p_quantity integer, p_badge boolean)
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  option_row record;
begin
  if not coalesce(private.is_admin(), false) then
    raise exception using errcode = '42501', message = 'Inventory administration is restricted.';
  end if;
  if p_quantity is null or p_quantity not between 1 and 100000
     or jsonb_typeof(p_options) is distinct from 'array'
     or jsonb_array_length(p_options) not between 1 and 1000 then
    raise exception using errcode = '22023', message = 'Invalid stock preview.';
  end if;
  for option_row in
    select * from jsonb_to_recordset(p_options) as option_data(product_id uuid, size text, color text)
    order by product_id,size,color
  loop
    perform private.change_variant_stock(option_row.product_id,option_row.size,option_row.color,0,p_quantity,p_badge);
  end loop;
end;
$$;
revoke all on function public.espoza_restock_empty_variants(jsonb,integer,boolean) from public, anon, authenticated;
grant execute on function public.espoza_restock_empty_variants(jsonb,integer,boolean) to authenticated;

create or replace function private.variant_inventory_log(p_product_id uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select coalesce(jsonb_agg(to_jsonb(history) order by history.id desc), '[]'::jsonb)
  from (
    select size,color,delta,reason,order_id,actor_id,recorded_at,id,stock_before,stock_after
    from private.variant_inventory_history
    where product_id = p_product_id and private.is_admin()
    order by id desc limit 50
  ) as history
);

create or replace function private.set_variant_inventory(p_product_id uuid, p_rows jsonb, p_expected jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  current_inventory jsonb;
begin
  if not coalesce(private.is_admin(), false) then
    raise exception using errcode = '42501', message = 'Inventory administration is restricted.';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 500
     or jsonb_typeof(p_expected) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid inventory rows.';
  end if;

  -- Checkout locks these same size rows before it reserves color stock.
  perform 1 from public.product_sizes where product_id = p_product_id order by size for update;
  select coalesce(jsonb_agg(jsonb_build_object('size',size,'color',color,'stock',stock)), '[]'::jsonb)
  into current_inventory
  from public.product_variant_inventory where product_id = p_product_id;
  if not (current_inventory @> p_expected and p_expected @> current_inventory) then
    raise exception using errcode = '40001', message = 'Stock changed. Reopen the inventory form before saving.';
  end if;

  if not exists(select 1 from public.product_sizes where product_id = p_product_id)
     or exists(
       select 1 from jsonb_to_recordset(p_rows) as requested(size text,color text,stock integer)
       where requested.stock is null or requested.stock not between 0 and 100000
         or not exists(select 1 from public.product_sizes where product_id = p_product_id and size = requested.size)
         or not (
           exists(select 1 from public.product_colors where product_id = p_product_id and name = requested.color)
           or (requested.color = '' and not exists(select 1 from public.product_colors where product_id = p_product_id))
         )
     ) or exists(
       select 1 from public.product_sizes as sizes cross join (
         select name from public.product_colors where product_id = p_product_id
         union all select '' where not exists(select 1 from public.product_colors where product_id = p_product_id)
       ) as colors
       where sizes.product_id = p_product_id
         and not exists(select 1 from jsonb_to_recordset(p_rows) as requested(size text,color text)
           where requested.size = sizes.size and requested.color = colors.name)
     ) then
    raise exception using errcode = '22023', message = 'Enter stock for every valid size and color.';
  end if;

  insert into private.variant_inventory_history(product_id,size,color,delta,reason,actor_id,stock_before,stock_after)
  select p_product_id, coalesce(previous.size, requested.size), coalesce(previous.color, requested.color),
    coalesce(requested.stock,0) - coalesce(previous.stock,0), 'adjustment', auth.uid(), previous.stock, requested.stock
  from jsonb_to_recordset(p_rows) as requested(size text,color text,stock integer)
  left join (select size,color,stock from public.product_variant_inventory where product_id = p_product_id) as previous using(size,color)
  where coalesce(requested.stock,0) <> coalesce(previous.stock,0);

  insert into public.product_variant_inventory as existing(product_id,size,color,stock)
  select p_product_id, size,color,stock from jsonb_to_recordset(p_rows) as requested(size text,color text,stock integer)
  on conflict (product_id,size,color) do update
  set stock = excluded.stock, restocked_until = case when excluded.stock = 0 then null else existing.restocked_until end
  where existing.stock is distinct from excluded.stock;

  perform private.sync_variant_size_stock(p_product_id, size)
  from public.product_sizes where product_id = p_product_id;
end;
$$;

CREATE OR REPLACE FUNCTION public.espoza_create_order_with_inventory(p_order jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_item jsonb;
  v_product_id uuid;
  v_size text;
  v_qty integer;
  v_order_id uuid;
  v_has_sizes boolean;
  v_price numeric;
  v_active boolean;
begin
  if p_order is null or jsonb_typeof(p_order->'items') <> 'array' then
    raise exception 'بيانات الطلب غير صالحة';
  end if;

  for v_item in select value from jsonb_array_elements(p_order->'items')
  loop
    v_product_id := nullif(v_item->>'product_id','')::uuid;
    v_size := coalesce(v_item->>'size','');
    v_qty := greatest(1, coalesce((v_item->>'qty')::integer,1));

    if v_product_id is null then
      raise exception 'تعذر تحديد المنتج';
    end if;

    select price, active into v_price, v_active
    from public.products where id=v_product_id;
    if not found or v_active is distinct from true then
      raise exception 'هذا المنتج لم يعد متاحاً';
    end if;
    if round(v_price::numeric,2) <> round(coalesce((v_item->>'price')::numeric,-1),2) then
      raise exception 'تغيّر سعر المنتج. حدّثي الصفحة ثم أعيدي المحاولة';
    end if;

    select exists(select 1 from public.product_sizes where product_id=v_product_id)
      into v_has_sizes;

    if v_has_sizes and not exists (
      select 1 from public.product_sizes where product_id = v_product_id and size = v_size
    ) then
      raise exception 'المقاس % غير متوفر لهذا المنتج', v_size;
    end if;
  end loop;

  insert into public.orders (
    customer_id, customer_name, phone, region, address, items,
    coupon_id, subtotal, discount, delivery_fee, total, status,
    notes, payment_status, source
  ) values (
    nullif(p_order->>'customer_id','')::uuid,
    p_order->>'customer_name',
    p_order->>'phone',
    p_order->>'region',
    p_order->>'address',
    p_order->'items',
    nullif(p_order->>'coupon_id','')::uuid,
    coalesce((p_order->>'subtotal')::numeric,0),
    coalesce((p_order->>'discount')::numeric,0),
    coalesce((p_order->>'delivery_fee')::numeric,0),
    coalesce((p_order->>'total')::numeric,0),
    coalesce(p_order->>'status','new'),
    nullif(p_order->>'notes',''),
    coalesce(p_order->>'payment_status','cod'),
    coalesce(p_order->>'source','website')
  ) returning id into v_order_id;

  return v_order_id;
end;
$function$;

-- All storefront orders enter through espoza_checkout_order and its existing idempotency ledger.
revoke execute on function public.espoza_create_order_with_inventory(jsonb),
  public.espoza_create_order_once(uuid,jsonb), private.create_checkout_order_once(uuid,jsonb)
  from public, anon, authenticated;
drop policy if exists "public create orders" on public.orders;
drop policy if exists "customers create own orders" on public.orders;

notify pgrst, 'reload schema';
commit;
