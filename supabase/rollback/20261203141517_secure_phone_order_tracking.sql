-- Revert checkout, receipts, admin details and queued email to their previous payloads.
-- Retain issued codes and their phone-protected lookup so previously shared links still work.
-- Keep the retired one-argument lookup inaccessible.
begin;

create or replace function private.checkout_order(p_request_id uuid, p_order jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  saved_id uuid;
  saved_code uuid;
  saved_created_at timestamptz;
begin
  saved_id := private.create_checkout_order_once(p_request_id, p_order - 'first_touch' - 'last_touch' - 'language');
  insert into private.order_checkout_details(order_id, country_code, city, email, first_touch, last_touch, language)
  values (saved_id, nullif(p_order->>'country_code',''), nullif(p_order->>'city',''), nullif(p_order->>'email',''),
          nullif(p_order->>'first_touch',''), nullif(p_order->>'last_touch',''), coalesce(nullif(p_order->>'language',''),'ar'))
  on conflict (order_id) do nothing;

  select details.tracking_code, orders.created_at into strict saved_code, saved_created_at
  from public.orders as orders
  join private.order_checkout_details as details on details.order_id = orders.id
  where orders.id = saved_id;

  return jsonb_build_object('id', saved_id, 'tracking_code', saved_code, 'created_at', saved_created_at);
end;
$$;

create or replace function private.admin_checkout_details(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select to_jsonb(details)
  from private.order_checkout_details as details
  where details.order_id = p_order_id and private.is_admin()
);

create or replace function private.customer_order_receipt(p_order_id uuid)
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

create or replace function public.espoza_claim_order_notifications(p_channels text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  email_slots integer;
  telegram_slots integer;
  payload jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('espoza:order-notification-claims',0));
  update private.order_notification_outbox set failed_at=now(), lease_token=null, lease_until=null
  where sent_at is null and failed_at is null and attempts>=5 and lease_until<=now();
  select greatest(0, least(100-count(*) filter (
    where sent_at >= date_trunc('day',now() at time zone 'UTC') at time zone 'UTC' or lease_until > now()
  ), 3000-count(*) filter (
    where sent_at >= date_trunc('month',now() at time zone 'UTC') at time zone 'UTC' or lease_until > now()
  ))) into email_slots
  from private.order_notification_outbox where channel='email';
  select case when exists(
    select 1 from private.order_notification_outbox where channel='telegram' and lease_until>now()
  ) then 0 else 1 end into telegram_slots;

  with email_candidates as (
    select order_id,channel from private.order_notification_outbox
    where channel='email' and 'email'=any(p_channels) and sent_at is null and failed_at is null
      and next_attempt_at<=now() and (lease_until is null or lease_until<=now())
    order by next_attempt_at,order_id limit least(4,email_slots) for update skip locked
  ), telegram_candidates as (
    select order_id,channel from private.order_notification_outbox
    where channel='telegram' and 'telegram'=any(p_channels) and sent_at is null and failed_at is null
      and next_attempt_at<=now() and (lease_until is null or lease_until<=now())
    order by next_attempt_at,order_id limit telegram_slots for update skip locked
  ), candidates as (
    select * from email_candidates union all select * from telegram_candidates
  ), claimed as (
    update private.order_notification_outbox as job
    set lease_token=gen_random_uuid(), lease_until=now()+interval '2 minutes',attempts=job.attempts+1
    from candidates where job.order_id=candidates.order_id and job.channel=candidates.channel
    returning job.order_id,job.channel,job.lease_token
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',claimed.order_id,'channel',claimed.channel,'lease',claimed.lease_token,
    'email',case when claimed.channel='email' then details.email end,
    'tracking_code',case when claimed.channel='email' then details.tracking_code end,
    'language',details.language
  )), '[]'::jsonb) into payload
  from claimed join private.order_checkout_details details on details.order_id=claimed.order_id;
  return payload;
end;
$$;

notify pgrst, 'reload schema';
commit;
