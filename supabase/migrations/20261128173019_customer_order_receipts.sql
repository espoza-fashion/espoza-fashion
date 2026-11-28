create function private.customer_order_receipt(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select jsonb_build_object(
    'id', orders.id,
    'created_at', orders.created_at,
    'tracking_code', details.tracking_code,
    'order', jsonb_build_object(
      'customer_name', orders.customer_name, 'phone', orders.phone,
      'city', details.city, 'address', orders.address, 'region', orders.region,
      'items', orders.items, 'subtotal', orders.subtotal, 'discount', orders.discount,
      'delivery_fee', orders.delivery_fee, 'total', orders.total, 'status', orders.status
    )
  )
  from public.orders
  join public.customers on customers.id = orders.customer_id
  left join private.order_checkout_details details on details.order_id = orders.id
  where orders.id = p_order_id and customers.user_id = (select auth.uid())
);

create function public.espoza_customer_order_receipt(p_order_id uuid)
returns jsonb language sql stable security invoker set search_path = ''
return private.customer_order_receipt(p_order_id);

revoke execute on function private.customer_order_receipt(uuid), public.espoza_customer_order_receipt(uuid) from public, anon, authenticated;
grant execute on function private.customer_order_receipt(uuid), public.espoza_customer_order_receipt(uuid) to authenticated;
notify pgrst, 'reload schema';
