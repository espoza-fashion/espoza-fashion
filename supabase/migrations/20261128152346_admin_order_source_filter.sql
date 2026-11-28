create function private.admin_order_sources(p_order_ids uuid[])
returns jsonb language sql stable security definer set search_path = ''
return (
  select coalesce(jsonb_agg(jsonb_build_object('order_id',order_id,'channel',last_touch)), '[]'::jsonb)
  from private.order_checkout_details
  where private.is_admin() and cardinality(p_order_ids) <= 500
    and order_id = any(p_order_ids)
);

create function public.espoza_admin_order_sources(p_order_ids uuid[])
returns jsonb language sql stable security invoker set search_path = ''
return private.admin_order_sources(p_order_ids);

revoke execute on function private.admin_order_sources(uuid[]), public.espoza_admin_order_sources(uuid[])
  from public, anon, authenticated;
grant execute on function private.admin_order_sources(uuid[]), public.espoza_admin_order_sources(uuid[]) to authenticated;
notify pgrst, 'reload schema';
