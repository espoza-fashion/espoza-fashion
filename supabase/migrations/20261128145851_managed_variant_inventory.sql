create table public.product_variant_inventory (
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  color text not null,
  stock integer not null check (stock between 0 and 100000),
  primary key (product_id, size, color)
);

alter table public.product_variant_inventory enable row level security;
revoke all on public.product_variant_inventory from public, anon, authenticated;
grant select on public.product_variant_inventory to anon, authenticated;
create policy "read active variants" on public.product_variant_inventory for select to anon, authenticated
using (exists (select 1 from public.products where id = product_id and active));
create policy "admins read all variants" on public.product_variant_inventory for select to authenticated
using (private.is_admin());

create table private.variant_inventory_history (
  id bigint generated always as identity primary key,
  product_id uuid not null,
  size text not null,
  color text not null,
  delta integer not null,
  reason text not null,
  order_id uuid,
  actor_id uuid,
  recorded_at timestamptz not null default clock_timestamp()
);
create index variant_inventory_history_product_id_idx on private.variant_inventory_history(product_id, id);
alter table private.variant_inventory_history enable row level security;
revoke all on private.variant_inventory_history from public, anon, authenticated;

create function private.reserve_order_variants()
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

revoke execute on function private.reserve_order_variants() from public, anon, authenticated;
create trigger trg_zz_reserve_order_variants before insert on public.orders
for each row execute function private.reserve_order_variants();

create function private.set_variant_inventory(p_product_id uuid, p_rows jsonb, p_expected jsonb)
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

create function public.espoza_set_variant_inventory(p_product_id uuid, p_rows jsonb, p_expected jsonb)
returns void language sql security invoker set search_path = ''
return private.set_variant_inventory(p_product_id,p_rows,p_expected);

create function private.variant_inventory_log(p_product_id uuid)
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

create function public.espoza_variant_inventory_log(p_product_id uuid)
returns jsonb language sql stable security invoker set search_path = ''
return private.variant_inventory_log(p_product_id);

revoke execute on function private.set_variant_inventory(uuid,jsonb,jsonb), public.espoza_set_variant_inventory(uuid,jsonb,jsonb),
  private.variant_inventory_log(uuid), public.espoza_variant_inventory_log(uuid) from public, anon, authenticated;
grant execute on function private.set_variant_inventory(uuid,jsonb,jsonb), public.espoza_set_variant_inventory(uuid,jsonb,jsonb),
  private.variant_inventory_log(uuid), public.espoza_variant_inventory_log(uuid) to authenticated;
notify pgrst, 'reload schema';
