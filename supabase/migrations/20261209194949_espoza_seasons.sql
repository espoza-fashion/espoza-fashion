create policy "public read Espoza seasons" on public.store_settings
for select to anon, authenticated using (key = 'espoza_seasons');

insert into public.store_settings(key,value)
values ('espoza_seasons','{"active":"christmas","templates":{}}'::jsonb)
on conflict(key) do nothing;

create or replace function private.customer_order_receipt(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select jsonb_build_object(
    'id',o.id,'created_at',o.created_at,'tracking_code',r.code,
    'order',jsonb_build_object(
      'customer_name',o.customer_name,'phone',o.phone,'city',d.city,'address',o.address,
      'region',o.region,'items',o.items,'subtotal',o.subtotal,'discount',o.discount,
      'delivery_fee',o.delivery_fee,'total',o.total,'status',o.status
    )
  )
  from public.orders o
  join public.customers c on c.id=o.customer_id
  left join private.order_checkout_details d on d.order_id=o.id
  left join private.order_tracking_refs r on r.order_id=o.id
  where o.id=p_order_id and c.user_id=(select auth.uid())
);

notify pgrst,'reload schema';
