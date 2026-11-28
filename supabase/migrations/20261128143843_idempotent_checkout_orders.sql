create table private.checkout_requests (
  request_id uuid primary key,
  user_id uuid,
  payload_hash bytea not null,
  order_id uuid unique references public.orders(id) on delete set null
);

alter table private.checkout_requests enable row level security;
revoke all on private.checkout_requests from public, anon, authenticated;

create function private.create_checkout_order_once(p_request_id uuid, p_order jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  request_hash bytea;
  saved_request private.checkout_requests%rowtype;
  saved_order_id uuid;
begin
  if p_request_id is null or jsonb_typeof(p_order) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Invalid checkout request.';
  end if;

  request_hash := sha256(convert_to(p_order::text, 'UTF8'));

  -- The unique key makes concurrent retries wait for the original transaction.
  insert into private.checkout_requests (request_id, user_id, payload_hash)
  values (p_request_id, caller_id, request_hash)
  on conflict (request_id) do nothing;

  if not found then
    select * into strict saved_request
    from private.checkout_requests
    where request_id = p_request_id;

    if saved_request.user_id is distinct from caller_id or saved_request.payload_hash <> request_hash then
      raise exception using errcode = '22023', message = 'Checkout request does not match.';
    end if;
    if saved_request.order_id is null then
      raise exception using errcode = '22023', message = 'The original order is no longer available.';
    end if;
    return saved_request.order_id;
  end if;

  if nullif(p_order->>'customer_id', '') is not null and not exists (
    select 1 from public.customers
    where id = (p_order->>'customer_id')::uuid and user_id = caller_id
  ) then
    raise exception using errcode = '22023', message = 'Invalid checkout customer.';
  end if;

  -- A failed order rolls back the reservation along with any inventory changes.
  saved_order_id := public.espoza_create_order_with_inventory(p_order);
  if saved_order_id is null then
    raise exception 'Checkout did not return an order ID.';
  end if;

  update private.checkout_requests
  set order_id = saved_order_id
  where request_id = p_request_id;
  return saved_order_id;
end;
$$;

create function public.espoza_create_order_once(p_request_id uuid, p_order jsonb)
returns uuid
language sql
security invoker
set search_path = ''
return private.create_checkout_order_once(p_request_id, p_order);

revoke execute on function private.create_checkout_order_once(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.espoza_create_order_once(uuid, jsonb) from public, anon, authenticated;
grant execute on function private.create_checkout_order_once(uuid, jsonb) to anon, authenticated;
grant execute on function public.espoza_create_order_once(uuid, jsonb) to anon, authenticated;
