create table private.order_checkout_details (
  order_id uuid primary key references public.orders(id) on delete cascade,
  tracking_code uuid not null unique default gen_random_uuid(),
  country_code text check (country_code in ('+970', '+972')),
  city text check (length(city) between 1 and 120),
  email text check (length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  first_touch text check (first_touch in ('instagram', 'facebook', 'whatsapp', 'tiktok', 'snapchat', 'google', 'direct', 'other')),
  last_touch text check (last_touch in ('instagram', 'facebook', 'whatsapp', 'tiktok', 'snapchat', 'google', 'direct', 'other')),
  carrier text check (length(carrier) <= 120),
  shipment_number text check (length(shipment_number) <= 120),
  internal_note text check (length(internal_note) <= 2000),
  customer_note text check (length(customer_note) <= 1000)
);

create table private.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  customer_note text,
  changed_at timestamptz not null default clock_timestamp()
);

create index order_status_history_order_id_idx on private.order_status_history(order_id, id);
alter table private.order_checkout_details enable row level security;
alter table private.order_status_history enable row level security;
revoke all on private.order_checkout_details, private.order_status_history from public, anon, authenticated;

create function private.log_order_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into private.order_status_history(order_id, status)
    values (new.id, coalesce(new.status, 'new'));
  end if;
  return new;
end;
$$;

revoke execute on function private.log_order_status() from public, anon, authenticated;
create trigger log_customer_order_status
after insert or update of status on public.orders
for each row execute function private.log_order_status();

create function private.checkout_order(p_request_id uuid, p_order jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  saved_id uuid;
  saved_code uuid;
  saved_created_at timestamptz;
begin
  saved_id := private.create_checkout_order_once(p_request_id, p_order - 'first_touch' - 'last_touch');
  insert into private.order_checkout_details(order_id, country_code, city, email, first_touch, last_touch)
  values (saved_id, nullif(p_order->>'country_code',''), nullif(p_order->>'city',''), nullif(p_order->>'email',''),
          nullif(p_order->>'first_touch',''), nullif(p_order->>'last_touch',''))
  on conflict (order_id) do nothing;

  select details.tracking_code, orders.created_at into strict saved_code, saved_created_at
  from public.orders as orders
  join private.order_checkout_details as details on details.order_id = orders.id
  where orders.id = saved_id;

  return jsonb_build_object('id', saved_id, 'tracking_code', saved_code, 'created_at', saved_created_at);
end;
$$;

create function public.espoza_checkout_order(p_request_id uuid, p_order jsonb)
returns jsonb language sql security invoker set search_path = ''
return private.checkout_order(p_request_id, p_order);

create function private.track_order(p_code uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select jsonb_build_object(
    'status', orders.status,
    'created_at', orders.created_at,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('status', history.status, 'changed_at', history.changed_at, 'note', history.customer_note) order by history.id)
      from private.order_status_history as history where history.order_id = orders.id
    ), '[]'::jsonb)
  )
  from public.orders as orders
  where orders.id = coalesce((
    select details.order_id from private.order_checkout_details as details where details.tracking_code = p_code
  ), p_code)
);

create function public.espoza_track_order(p_code uuid)
returns jsonb language sql stable security invoker set search_path = ''
return private.track_order(p_code);

create function private.admin_checkout_details(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select to_jsonb(details)
  from private.order_checkout_details as details
  where details.order_id = p_order_id and private.is_admin()
);

create function public.espoza_admin_checkout_details(p_order_id uuid)
returns jsonb language sql stable security invoker set search_path = ''
return private.admin_checkout_details(p_order_id);

revoke execute on function private.checkout_order(uuid,jsonb), public.espoza_checkout_order(uuid,jsonb),
  private.track_order(uuid), public.espoza_track_order(uuid), private.admin_checkout_details(uuid),
  public.espoza_admin_checkout_details(uuid) from public, anon, authenticated;

grant execute on function private.checkout_order(uuid,jsonb), public.espoza_checkout_order(uuid,jsonb),
  private.track_order(uuid), public.espoza_track_order(uuid) to anon, authenticated;
grant execute on function private.admin_checkout_details(uuid), public.espoza_admin_checkout_details(uuid) to authenticated;

create function private.save_order_fulfillment(p_order_id uuid, p_details jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  current_status text;
  previous_note text;
  next_note text := nullif(btrim(p_details->>'customer_note'),'');
begin
  if not coalesce(private.is_admin(), false) then
    raise exception using errcode = '42501', message = 'Order administration is restricted.';
  end if;
  select status into strict current_status from public.orders where id = p_order_id for update;
  select customer_note into previous_note from private.order_checkout_details where order_id = p_order_id;
  insert into private.order_checkout_details(order_id, carrier, shipment_number, internal_note, customer_note)
  values (p_order_id, nullif(btrim(p_details->>'carrier'),''), nullif(btrim(p_details->>'shipment_number'),''),
          nullif(btrim(p_details->>'internal_note'),''), next_note)
  on conflict (order_id) do update
  set carrier = excluded.carrier, shipment_number = excluded.shipment_number,
      internal_note = excluded.internal_note, customer_note = excluded.customer_note;

  if next_note is not null and next_note is distinct from previous_note then
    insert into private.order_status_history(order_id, status, customer_note)
    values (p_order_id, coalesce(current_status, 'new'), next_note);
  end if;
end;
$$;

create function public.espoza_save_order_fulfillment(p_order_id uuid, p_details jsonb)
returns void language sql security invoker set search_path = ''
return private.save_order_fulfillment(p_order_id, p_details);

revoke execute on function private.save_order_fulfillment(uuid,jsonb), public.espoza_save_order_fulfillment(uuid,jsonb)
  from public, anon, authenticated;
grant execute on function private.save_order_fulfillment(uuid,jsonb), public.espoza_save_order_fulfillment(uuid,jsonb)
  to authenticated;

notify pgrst, 'reload schema';
