create function private.best_selling_products()
returns uuid[] language sql stable security definer set search_path = ''
return (
  select coalesce(array_agg(ranked.id order by ranked.units desc, ranked.id), '{}'::uuid[])
  from (
    select products.id, sum((line.item->>'qty')::integer) as units
    from public.orders as orders
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(orders.items) = 'array' then orders.items else '[]'::jsonb end
    ) as line(item)
    join public.products as products on products.id::text = line.item->>'product_id' and products.active
    where orders.status = 'completed' and orders.created_at >= now() - interval '180 days'
      and line.item->>'qty' ~ '^[1-9][0-9]{0,2}$'
    group by products.id order by units desc, products.id limit 12
  ) as ranked
);

create function public.espoza_best_selling_products()
returns uuid[] language sql stable security invoker set search_path = ''
return private.best_selling_products();

revoke execute on function private.best_selling_products(), public.espoza_best_selling_products() from public, anon, authenticated;
grant execute on function private.best_selling_products(), public.espoza_best_selling_products() to anon, authenticated;
notify pgrst, 'reload schema';
