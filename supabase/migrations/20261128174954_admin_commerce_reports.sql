create function private.admin_commerce_report(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.is_admin() is not true then
    raise exception using errcode = '42501', message = 'Administrator permission required';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception using errcode = '22023', message = 'Invalid reporting period';
  end if;

  return (
    with selected_orders as (
      select case when status = 'processing' then 'preparing' else status end as status,
        total, discount, delivery_fee, items
      from public.orders
      where created_at >= (p_from::timestamp at time zone 'Asia/Hebron')
        and created_at < ((p_to + 1)::timestamp at time zone 'Asia/Hebron')
    ), order_statuses as (
      select status, count(*) as count from selected_orders group by status
    ), sold_lines as (
      select nullif(item->>'product_id', '') as product_id,
        nullif(left(coalesce(item->>'name', item->>'product_name', ''), 200), '') as saved_name,
        coalesce(item->>'qty', item->>'quantity') as qty
      from selected_orders
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(items) = 'array' then items else '[]'::jsonb end
      ) as line(item)
      where status = 'completed'
    ), bestselling as (
      select line.product_id, coalesce(p.name, max(line.saved_name)) as name, p.name_en, p.name_he,
        sum(line.qty::integer) as units
      from sold_lines line left join public.products p on p.id::text = line.product_id
      where line.qty ~ '^[1-9][0-9]{0,5}$' and (line.product_id is not null or line.saved_name is not null)
      group by line.product_id, p.name, p.name_en, p.name_he,
        case when line.product_id is null then line.saved_name end
      order by units desc, name, line.product_id
      limit 20
    ), inventory as (
      select p.id, p.name, p.name_en, p.name_he,
        case when v.records > 0 then v.units
          when s.records > 0 then s.units else p.stock end as units,
        case when v.records > 0 then v.empty_options
          when s.records > 0 then s.empty_options when p.stock = 0 then 1 else 0 end as empty_options
      from public.products p
      cross join lateral (
        select count(*) as records, sum(stock) as units, count(*) filter(where stock = 0) as empty_options
        from public.product_variant_inventory where product_id = p.id
      ) v
      cross join lateral (
        select count(*) as records, case when count(stock) = count(*) then sum(stock) end as units,
          count(*) filter(where stock = 0) as empty_options
        from public.product_sizes where product_id = p.id
      ) s
      where p.active and p.archived_at is null
    )
    select jsonb_build_object(
      'orders', (select count(*) from selected_orders),
      'completed_orders', (select count(*) from selected_orders where status = 'completed'),
      'sales', (select coalesce(sum(total),0) from selected_orders where status = 'completed'),
      'discounts', (select coalesce(sum(discount),0) from selected_orders where status = 'completed'),
      'delivery', (select coalesce(sum(delivery_fee),0) from selected_orders where status = 'completed'),
      'statuses', (select coalesce(jsonb_object_agg(status, count) filter (where status is not null), '{}') from order_statuses),
      'best_selling', (select coalesce(jsonb_agg(to_jsonb(bestselling) order by units desc,name,product_id),'[]') from bestselling),
      'active_products', (select count(*) from inventory),
      'out_of_stock', (select count(*) from inventory where units = 0),
      'unknown_stock', (select count(*) from inventory where units is null),
      'stock_units', (select sum(units) from inventory),
      'inventory', (select coalesce(jsonb_agg(to_jsonb(inventory) order by units asc nulls last,name,id),'[]') from inventory)
    )
  );
end;
$$;

create function public.espoza_admin_commerce_report(p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = ''
return private.admin_commerce_report(p_from, p_to);

revoke execute on function private.admin_commerce_report(date,date), public.espoza_admin_commerce_report(date,date) from public, anon, authenticated;
grant execute on function private.admin_commerce_report(date,date), public.espoza_admin_commerce_report(date,date) to authenticated;
notify pgrst, 'reload schema';
