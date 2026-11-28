insert into public.store_settings(key,value) values ('stock_low_threshold','2'::jsonb) on conflict (key) do nothing;

create function private.admin_stock_and_usage()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  threshold integer;
  usage_bytes bigint;
  low_rows jsonb;
begin
  if not coalesce(private.is_admin(),false) then return null; end if;

  select case when value #>> '{}' ~ '^[0-9]{1,3}$' then (value #>> '{}')::integer else 2 end
  into threshold from public.store_settings where key = 'stock_low_threshold';
  threshold := coalesce(threshold,2);

  select coalesce(sum((metadata->>'size')::bigint),0) into usage_bytes
  from storage.objects where metadata->>'size' ~ '^[0-9]{1,15}$';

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
  select coalesce(jsonb_agg(to_jsonb(selected) order by stock,name,size,color),'[]'::jsonb) into low_rows
  from (select * from inventory where stock <= threshold order by stock,name,size,color limit 50) selected;

  return jsonb_build_object('threshold',threshold,'stock',low_rows,'database_bytes',pg_database_size(current_database()),'storage_bytes',usage_bytes);
end;
$$;

create function public.espoza_admin_stock_and_usage()
returns jsonb language sql stable security invoker set search_path = ''
return private.admin_stock_and_usage();

revoke execute on function private.admin_stock_and_usage(), public.espoza_admin_stock_and_usage() from public, anon, authenticated;
grant execute on function private.admin_stock_and_usage(), public.espoza_admin_stock_and_usage() to authenticated;
notify pgrst, 'reload schema';
