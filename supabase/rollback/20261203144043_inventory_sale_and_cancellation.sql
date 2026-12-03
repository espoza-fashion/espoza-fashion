-- Roll back the seed first. Historical quantities and published stock badges are retained.
begin;
drop trigger restore_cancelled_variants on public.orders;
drop function private.restore_cancelled_variants();
drop function public.espoza_restock_empty_variants(jsonb,integer,boolean);
drop function public.espoza_change_variant_stock(uuid,text,text,integer,integer,boolean);
drop function private.change_variant_stock(uuid,text,text,integer,integer,boolean);
drop index private.variant_inventory_one_cancellation_per_option;

create or replace function private.reserve_order_variants()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  item jsonb;
  selected_product uuid;
  quantity integer;
begin
  if new.source is distinct from 'website' then return new; end if;
  for item in select value from jsonb_array_elements(new.items)
  loop
    selected_product := (item->>'product_id')::uuid;
    if not exists(select 1 from public.product_variant_inventory where product_id = selected_product) then continue; end if;
    quantity := (item->>'qty')::integer;
    if quantity is null or quantity <= 0 then
      raise exception using errcode = '22023', message = 'Invalid item quantity.';
    end if;
    update public.product_variant_inventory
    set stock = stock - quantity
    where product_id = selected_product and size = item->>'size' and color = item->>'color' and stock >= quantity;
    if not found then
      raise exception using errcode = '22023', message = 'نفدت الكمية المتاحة لهذا اللون والمقاس.';
    end if;
    insert into private.variant_inventory_history(product_id,size,color,delta,reason,order_id)
    values (selected_product,item->>'size',item->>'color',-quantity,'sale',new.id);
  end loop;
  return new;
end;
$$;

create or replace function private.variant_inventory_log(p_product_id uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select coalesce(jsonb_agg(to_jsonb(history) order by history.id desc), '[]'::jsonb)
  from (
    select size,color,delta,reason,order_id,recorded_at,id
    from private.variant_inventory_history
    where product_id = p_product_id and private.is_admin()
    order by id desc limit 50
  ) as history
);

drop function private.sync_variant_size_stock(uuid,text);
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
     or not exists(select 1 from public.product_colors where product_id = p_product_id)
     or exists(
       select 1 from jsonb_to_recordset(p_rows) as requested(size text,color text,stock integer)
       where requested.stock is null or requested.stock not between 0 and 100000
         or not exists(select 1 from public.product_sizes where product_id = p_product_id and size = requested.size)
         or not exists(select 1 from public.product_colors where product_id = p_product_id and name = requested.color)
     ) or exists(
       select 1 from public.product_sizes as sizes cross join public.product_colors as colors
       where sizes.product_id = p_product_id and colors.product_id = p_product_id
         and not exists(select 1 from jsonb_to_recordset(p_rows) as requested(size text,color text)
           where requested.size = sizes.size and requested.color = colors.name)
     ) then
    raise exception using errcode = '22023', message = 'Enter stock for every valid size and color.';
  end if;

  insert into private.variant_inventory_history(product_id,size,color,delta,reason,actor_id)
  select p_product_id, coalesce(previous.size, requested.size), coalesce(previous.color, requested.color),
    coalesce(requested.stock,0) - coalesce(previous.stock,0), 'adjustment', auth.uid()
  from (select size,color,stock from public.product_variant_inventory where product_id = p_product_id) as previous
  full join jsonb_to_recordset(p_rows) as requested(size text,color text,stock integer) using(size,color)
  where coalesce(requested.stock,0) <> coalesce(previous.stock,0);

  delete from public.product_variant_inventory where product_id = p_product_id;
  insert into public.product_variant_inventory(product_id,size,color,stock)
  select p_product_id, size,color,stock from jsonb_to_recordset(p_rows) as requested(size text,color text,stock integer);

  update public.product_sizes as sizes
  set stock = totals.stock
  from (select size,sum(stock) as stock from public.product_variant_inventory where product_id = p_product_id group by size) as totals
  where sizes.product_id = p_product_id and sizes.size = totals.size;
end;
$$;

CREATE OR REPLACE FUNCTION public.espoza_create_order_with_inventory(p_order jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_item jsonb;
  v_product_id uuid;
  v_size text;
  v_qty integer;
  v_stock integer;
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

    if v_has_sizes and v_size <> '' then
      select stock into v_stock
      from public.product_sizes
      where product_id=v_product_id and size=v_size
      for update;

      if not found then
        raise exception 'المقاس % غير متوفر لهذا المنتج', v_size;
      end if;
      if v_stock < v_qty then
        raise exception 'نفدت الكمية المتاحة من المقاس %', v_size;
      end if;

      update public.product_sizes
      set stock = stock - v_qty
      where product_id=v_product_id and size=v_size;
    elsif v_has_sizes then
      raise exception 'يرجى اختيار المقاس';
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

grant execute on function public.espoza_create_order_with_inventory(jsonb),
  public.espoza_create_order_once(uuid,jsonb), private.create_checkout_order_once(uuid,jsonb)
  to anon, authenticated;
create policy "public create orders" on public.orders for insert to anon
  with check (status = 'new' and payment_status = 'cod' and source = 'website' and internal_notes is null);
create policy "customers create own orders" on public.orders for insert to authenticated
  with check (customer_id in (select c.id from public.customers c where c.user_id = (select auth.uid())));

notify pgrst, 'reload schema';
commit;
