-- Roll back the seed before there have been subsequent movements on its options.
begin;
lock table public.product_sizes, public.product_variant_inventory in share row exclusive mode;

do $$
begin
  if exists (
    select 1 from private.variant_inventory_history h
    left join public.product_variant_inventory v using(product_id,size,color)
    where h.reason = 'phase7a_seed_variant' and v.stock is distinct from h.stock_after
  ) or exists (
    select 1 from private.variant_inventory_history h
    left join public.product_sizes s using(product_id,size)
    where h.reason = 'phase7a_seed_size' and s.stock is distinct from h.stock_after
  ) or exists (
    select 1 from private.variant_inventory_history seed
    join private.variant_inventory_history movement using(product_id,size)
    where seed.reason in ('phase7a_seed_size','phase7a_seed_variant')
      and movement.id > seed.id
      and movement.reason not in ('phase7a_seed_size','phase7a_seed_variant')
  ) then
    raise exception 'Stock changed after seeding. Reconcile the affected options before rolling back.';
  end if;
end;
$$;

delete from public.product_variant_inventory v
using private.variant_inventory_history h
where h.reason = 'phase7a_seed_variant' and h.stock_before is null
  and (v.product_id,v.size,v.color) = (h.product_id,h.size,h.color);

update public.product_variant_inventory v
set stock = h.stock_before
from private.variant_inventory_history h
where h.reason = 'phase7a_seed_variant' and h.stock_before is not null
  and (v.product_id,v.size,v.color) = (h.product_id,h.size,h.color);

update public.product_sizes s
set stock = h.stock_before
from private.variant_inventory_history h
where h.reason = 'phase7a_seed_size' and (s.product_id,s.size) = (h.product_id,h.size);

update private.variant_inventory_history
set reason = reason || '_reverted'
where reason in ('phase7a_seed_size','phase7a_seed_variant');
commit;
