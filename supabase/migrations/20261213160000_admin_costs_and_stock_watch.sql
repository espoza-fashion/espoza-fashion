create table public.admin_daily_costs (
 day date primary key,
 goods numeric(12,2) not null check (goods between 0 and 9999999999.99),
 shipping numeric(12,2) not null check (shipping between 0 and 9999999999.99),
 other numeric(12,2) not null check (other between 0 and 9999999999.99)
);
alter table public.admin_daily_costs enable row level security;
revoke all on public.admin_daily_costs from public,anon,authenticated;
grant select,insert,update(goods,shipping,other) on public.admin_daily_costs to authenticated;
create policy verified_admin_costs on public.admin_daily_costs for all to authenticated
 using ((select private.is_admin()) and (select auth.jwt()->>'aal')='aal2')
 with check ((select private.is_admin()) and (select auth.jwt()->>'aal')='aal2');

-- No storage scans and no dashboard display limit for background checks.
create function private.stock_watch() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 threshold integer;
 low_rows jsonb;
begin
 if not coalesce(private.is_admin(),false) or (auth.jwt()->>'aal') is distinct from 'aal2' then return null; end if;
  select case when value #>> '{}' ~ '^[0-9]{1,3}$' then (value #>> '{}')::integer else 2 end
  into threshold from public.store_settings where key = 'stock_low_threshold';
  threshold := coalesce(threshold,2);
  with inventory as (
    select p.id,p.name,v.size,v.color,v.stock
    from public.products p join public.product_variant_inventory v on v.product_id=p.id where p.active
    union all
    select p.id,p.name,s.size,null,s.stock
    from public.products p join public.product_sizes s on s.product_id=p.id
    where p.active and not exists (select 1 from public.product_variant_inventory v where v.product_id=p.id)
    union all
    select p.id,p.name,null,null,p.stock
    from public.products p where p.active and not exists(select 1 from public.product_sizes s where s.product_id=p.id)
  )
 select coalesce(jsonb_agg(jsonb_build_array(id,size,color,stock)),'[]') into low_rows
 from inventory where stock<=threshold;
 return low_rows;
end;
$$;
create function public.espoza_stock_watch() returns jsonb language sql stable security invoker set search_path=''
return private.stock_watch();
revoke all on function private.stock_watch(), public.espoza_stock_watch() from public,anon,authenticated;
grant execute on function private.stock_watch(), public.espoza_stock_watch() to authenticated;
