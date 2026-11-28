create table private.stock_waitlist (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  color text not null,
  phone text not null check (phone ~ '^\+(970|972)[0-9]{8,9}$'),
  language text not null check (language in ('ar','en','he')),
  created_at timestamptz not null default now(),
  contacted_at timestamptz
);
create unique index stock_waitlist_pending_idx on private.stock_waitlist(product_id,size,color,phone) where contacted_at is null;
alter table private.stock_waitlist enable row level security;
revoke all on private.stock_waitlist from public, anon, authenticated;

create function private.join_stock_waitlist(p_product_id uuid,p_size text,p_color text,p_phone text,p_language text,p_consent boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  size_name text := coalesce(p_size,'');
  color_name text := coalesce(p_color,'');
  product_stock integer;
  variant_stock integer;
begin
  if p_consent is distinct from true or p_phone is null or p_phone !~ '^\+(970|972)[0-9]{8,9}$'
     or length(size_name) > 120 or length(color_name) > 120 or coalesce(p_language,'') not in ('ar','en','he') then
    raise exception using errcode = '22023', message = 'Invalid waitlist request.';
  end if;

  select stock into product_stock from public.products where id = p_product_id and active;
  if not found then raise exception using errcode = '22023', message = 'Product is unavailable.'; end if;
  if exists(select 1 from public.product_colors where product_id = p_product_id)
     and not exists(select 1 from public.product_colors where product_id = p_product_id and name = color_name) then
    raise exception using errcode = '22023', message = 'Choose one of the product colors.';
  end if;
  if exists(select 1 from public.product_variant_inventory where product_id = p_product_id) then
    select stock into variant_stock from public.product_variant_inventory
    where product_id = p_product_id and size = size_name and color = color_name;
    if not found then raise exception using errcode = '22023', message = 'Invalid product option.'; end if;
  elsif exists(select 1 from public.product_sizes where product_id = p_product_id) then
    select stock into variant_stock from public.product_sizes where product_id = p_product_id and size = size_name;
    if not found then raise exception using errcode = '22023', message = 'Choose one of the product sizes.'; end if;
  else
    variant_stock := product_stock;
  end if;

  if coalesce(variant_stock,1) > 0 and coalesce(product_stock,1) > 0 then
    raise exception using errcode = '22023', message = 'This product option is currently in stock.';
  end if;
  insert into private.stock_waitlist(product_id,size,color,phone,language)
  values (p_product_id,size_name,color_name,p_phone,p_language)
  on conflict do nothing;
end;
$$;

create function public.espoza_join_stock_waitlist(p_product_id uuid,p_size text,p_color text,p_phone text,p_language text,p_consent boolean)
returns void language sql security invoker set search_path = ''
return private.join_stock_waitlist(p_product_id,p_size,p_color,p_phone,p_language,p_consent);

create function private.pending_stock_waitlist()
returns jsonb language sql stable security definer set search_path = ''
return (
  select coalesce(jsonb_agg(to_jsonb(pending) order by pending.created_at), '[]'::jsonb)
  from (
    select w.id,w.size,w.color,w.phone,w.language,w.created_at,p.name,p.name_en,p.name_he,
      p.active and coalesce(p.stock,1) > 0 and case
        when exists(select 1 from public.product_variant_inventory where product_id = p.id)
          then coalesce((select stock from public.product_variant_inventory where product_id = p.id and size = w.size and color = w.color),0) > 0
        when exists(select 1 from public.product_sizes where product_id = p.id)
          then coalesce((select stock from public.product_sizes where product_id = p.id and size = w.size limit 1),0) > 0
        else true end as available
    from private.stock_waitlist as w join public.products as p on p.id = w.product_id
    where w.contacted_at is null and private.is_admin()
    order by w.created_at limit 500
  ) as pending
);

create function public.espoza_pending_stock_waitlist()
returns jsonb language sql stable security invoker set search_path = ''
return private.pending_stock_waitlist();

create function private.mark_stock_waitlist_contacted(p_id uuid)
returns void language sql security definer set search_path = ''
begin atomic
  update private.stock_waitlist set contacted_at = now()
  where id = p_id and contacted_at is null and private.is_admin();
end;

create function public.espoza_mark_stock_waitlist_contacted(p_id uuid)
returns void language sql security invoker set search_path = ''
return private.mark_stock_waitlist_contacted(p_id);

revoke execute on function private.join_stock_waitlist(uuid,text,text,text,text,boolean),
 public.espoza_join_stock_waitlist(uuid,text,text,text,text,boolean),
 private.pending_stock_waitlist(), public.espoza_pending_stock_waitlist(),
 private.mark_stock_waitlist_contacted(uuid), public.espoza_mark_stock_waitlist_contacted(uuid) from public, anon, authenticated;
grant execute on function private.join_stock_waitlist(uuid,text,text,text,text,boolean),
 public.espoza_join_stock_waitlist(uuid,text,text,text,text,boolean) to anon, authenticated;
grant execute on function private.pending_stock_waitlist(), public.espoza_pending_stock_waitlist(),
 private.mark_stock_waitlist_contacted(uuid), public.espoza_mark_stock_waitlist_contacted(uuid) to authenticated;
notify pgrst, 'reload schema';
