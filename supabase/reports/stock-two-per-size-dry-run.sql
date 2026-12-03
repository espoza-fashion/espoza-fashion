-- Read-only report. Run immediately before approving the separate stock seed migration.
select p.id as product_id, p.name, s.size, coalesce(c.name, '') as color,
  s.stock as previous_size_total, v.stock as previous_variant_stock, 2 as target_variant_stock
from public.products p
join public.product_sizes s on s.product_id = p.id
left join lateral (
  select distinct name from public.product_colors where product_id = p.id and nullif(trim(name), '') is not null
) c on true
left join public.product_variant_inventory v on v.product_id = p.id and v.size = s.size and v.color = coalesce(c.name, '')
where p.active
order by p.name, p.id, s.sort_order, s.size, c.name;
