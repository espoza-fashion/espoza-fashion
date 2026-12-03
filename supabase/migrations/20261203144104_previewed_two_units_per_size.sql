-- Apply only after reviewing the dry-run values and securing the private CSV backup.
begin;
lock table public.product_sizes, public.product_variant_inventory in share row exclusive mode;

with options as (
  select distinct s.product_id, s.size, coalesce(c.name, '') as color
  from public.product_sizes s join public.products p on p.id = s.product_id and p.active
  left join public.product_colors c on c.product_id = p.id and nullif(trim(c.name), '') is not null
)
insert into private.variant_inventory_history(product_id,size,color,delta,reason,stock_before,stock_after)
select o.product_id,o.size,o.color,2-coalesce(v.stock,0),'phase7a_seed_variant',v.stock,2
from options o left join public.product_variant_inventory v using(product_id,size,color)
where v.stock is distinct from 2;

insert into public.product_variant_inventory(product_id,size,color,stock)
select product_id,size,color,stock_after from private.variant_inventory_history
where reason = 'phase7a_seed_variant'
on conflict (product_id,size,color) do update set stock = excluded.stock;

with totals as (
  select v.product_id,v.size,sum(v.stock)::int as stock from public.product_variant_inventory v
  join public.products p on p.id = v.product_id and p.active
  where (v.color = '' and not exists (select 1 from public.product_colors c where c.product_id = v.product_id))
     or exists (select 1 from public.product_colors c where c.product_id = v.product_id and c.name = v.color)
  group by v.product_id,v.size
)
insert into private.variant_inventory_history(product_id,size,color,delta,reason,stock_before,stock_after)
select s.product_id,s.size,'',t.stock-coalesce(s.stock,0),'phase7a_seed_size',s.stock,t.stock
from public.product_sizes s join totals t using(product_id,size)
where s.stock is distinct from t.stock;

update public.product_sizes s
set stock = h.stock_after
from private.variant_inventory_history h
where h.reason = 'phase7a_seed_size' and s.product_id = h.product_id and s.size = h.size;
commit;
