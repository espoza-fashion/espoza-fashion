create table private.inventory_labels(
 id uuid primary key default gen_random_uuid(),product_id uuid not null references public.products(id) on delete cascade,
 size text not null,color text not null,unique(product_id,size,color)
);
create table private.packing_checks(
 order_id uuid primary key references public.orders(id) on delete cascade,
 verified_by uuid not null,verified_at timestamptz not null default clock_timestamp(),
 labels uuid[] not null
);
alter table private.inventory_labels enable row level security;
alter table private.packing_checks enable row level security;
revoke all on private.inventory_labels,private.packing_checks from public,anon,authenticated;
create trigger espoza_admin_activity after insert on private.packing_checks for each row execute function private.record_admin_activity();
create trigger espoza_admin_activity after insert on private.inventory_labels for each row execute function private.record_admin_activity();
create function private.pack_action(action text,target uuid,chosen_size text,chosen_color text,codes uuid[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 label private.inventory_labels%rowtype;
 items_snapshot jsonb;
 checked private.packing_checks%rowtype;
 qty integer;
begin
 if private.is_admin() is not true then raise insufficient_privilege; end if;
 if action='verify' then
  if coalesce(cardinality(codes),0) not between 1 and 250 then raise exception 'Invalid parcel';end if;
  select items into strict items_snapshot from public.orders where id=target and status in ('confirmed','preparing','processing') for update;
  if jsonb_typeof(items_snapshot) is distinct from 'array' or exists(
    select 1 from jsonb_array_elements(items_snapshot) x
    where coalesce((x->>'qty')::integer,0)<1 or x->>'product_id' is null)
    then raise exception 'Missing items'; end if;
  if exists(
   with expected as (select (x->>'product_id')::uuid pid,coalesce(x->>'size','') sz,coalesce(x->>'color','') col,sum((x->>'qty')::integer) n
    from jsonb_array_elements(items_snapshot) x group by 1,2,3),
   scanned as (select l.product_id pid,l.size sz,l.color col,count(*) n
    from unnest(codes) scan(code) left join private.inventory_labels l on l.id=scan.code group by 1,2,3)
   select 1 from expected full join scanned using(pid,sz,col) where expected.n is distinct from scanned.n
  ) then raise exception 'Parcel mismatch'; end if;
  insert into private.packing_checks(order_id,verified_by,labels) values(target,auth.uid(),codes) on conflict do nothing;
  select * into strict checked from private.packing_checks where order_id=target;
  if not (select array_agg(u order by u) from unnest(checked.labels) u)=(select array_agg(u order by u) from unnest(codes) u)
   then raise exception 'Parcel changed after verification'; end if;
  return jsonb_build_object('verified',checked.verified_at);
 elsif action='label' then
  if not exists(select 1 from public.products where id=target and archived_at is null)
   or not exists(select 1 from public.product_sizes where product_id=target and size=chosen_size)
   or (chosen_color='' and exists(select 1 from public.product_colors where product_id=target))
   or (chosen_color<>'' and not exists(select 1 from public.product_colors where product_id=target and name=chosen_color))
   or (exists(select 1 from public.product_variant_inventory where product_id=target)
     and not exists(select 1 from public.product_variant_inventory where product_id=target and size=chosen_size and color=chosen_color))
   then raise exception 'Invalid variant';end if;
  insert into private.inventory_labels(product_id,size,color) values(target,chosen_size,chosen_color) on conflict do nothing;
  select * into strict label from private.inventory_labels where product_id=target and size=chosen_size and color=chosen_color;
 elsif action='lookup' then
  select * into strict label from private.inventory_labels where id=target;
 else raise exception 'Invalid action';end if;
 select stock into qty from public.product_variant_inventory where product_id=label.product_id and size=label.size and color=label.color;
 if not found and not exists(select 1 from public.product_variant_inventory where product_id=label.product_id) then
  select stock into qty from public.product_sizes where product_id=label.product_id and size=label.size;
  return to_jsonb(label)||jsonb_build_object('stock',qty,'scope','size');
 end if;
 return to_jsonb(label)||jsonb_build_object('stock',qty,'scope','variant');
end;
$$;
create function public.espoza_pack(action text,target uuid,chosen_size text default '',chosen_color text default '',codes uuid[] default null)
returns jsonb language sql security invoker set search_path=''
return private.pack_action(action,target,chosen_size,chosen_color,codes);
revoke all on function private.pack_action(text,uuid,text,text,uuid[]),public.espoza_pack(text,uuid,text,text,uuid[]) from public,anon,authenticated;
grant execute on function private.pack_action(text,uuid,text,text,uuid[]),public.espoza_pack(text,uuid,text,text,uuid[]) to authenticated;
notify pgrst,'reload schema';
