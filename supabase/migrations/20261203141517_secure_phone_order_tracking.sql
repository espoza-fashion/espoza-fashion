begin;

alter table private.order_checkout_details
  add column public_tracking_code text unique,
  add column order_number bigint generated always as identity (start with 1001) unique;

create function private.assign_order_tracking_code()
returns trigger language plpgsql set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  entropy bytea;
  code text;
begin
  if new.public_tracking_code is not null then return new; end if;
  loop
    entropy := uuid_send(gen_random_uuid());
    select 'ESPOZA-' || string_agg(substr(alphabet, 1 + (get_byte(entropy, i) % 32), 1), '' order by i)
      into code from unnest(array[0,1,2,3,4,5,9,10]) as source(i);
    perform pg_advisory_xact_lock(hashtextextended(code, 28461));
    exit when not exists (
      select 1 from private.order_checkout_details where public_tracking_code = code
    );
  end loop;
  new.public_tracking_code := code;
  return new;
end;
$$;
revoke all on function private.assign_order_tracking_code() from public, anon, authenticated;
create trigger assign_order_tracking_code
before insert or update of public_tracking_code on private.order_checkout_details
for each row execute function private.assign_order_tracking_code();

update private.order_checkout_details set public_tracking_code = null;
alter table private.order_checkout_details disable trigger queue_checkout_notifications;
insert into private.order_checkout_details(order_id)
select id from public.orders
where not exists (select 1 from private.order_checkout_details where order_id = orders.id);
alter table private.order_checkout_details enable trigger queue_checkout_notifications;
alter table private.order_checkout_details
  alter column public_tracking_code set not null,
  add constraint espoza_tracking_code_format check (public_tracking_code ~ '^ESPOZA-[A-HJ-NP-Z2-9]{8}$');

create function private.order_phone_e164(p_phone text, p_country text)
returns text language sql immutable set search_path = ''
return case
  when p_phone ~ '^\+97[02]5[0-9]{8}$' then p_phone
  when p_phone ~ '^05[0-9]{8}$' and p_country in ('+970', '+972')
    then p_country || substr(p_phone, 2)
  else null
end;
revoke all on function private.order_phone_e164(text,text) from public, anon, authenticated;

create table private.order_tracking_attempts (
  fingerprint bytea primary key,
  attempts integer not null,
  penalties integer not null,
  window_start timestamptz not null,
  blocked_until timestamptz not null
);
alter table private.order_tracking_attempts enable row level security;
revoke all on private.order_tracking_attempts from public, anon, authenticated;
create index order_tracking_attempts_expiry on private.order_tracking_attempts(window_start);

create function private.use_tracking_attempt(p_key bytea, p_limit integer)
returns boolean language plpgsql set search_path = ''
as $$
declare
  stamp timestamptz := clock_timestamp();
  allowed boolean;
begin
  insert into private.order_tracking_attempts as a
    (fingerprint, attempts, penalties, window_start, blocked_until)
  values (p_key, 1, 0, stamp, '-infinity')
  on conflict (fingerprint) do update set
    attempts = case when a.window_start <= stamp - interval '10 minutes' then 1 else a.attempts + 1 end,
    penalties = case when a.window_start <= stamp - interval '1 day' then 0
                     when a.window_start > stamp - interval '10 minutes' and a.attempts + 1 > p_limit
                       then least(a.penalties + 1, 6) else a.penalties end,
    window_start = case when a.window_start <= stamp - interval '10 minutes' then stamp else a.window_start end,
    blocked_until = case when a.window_start > stamp - interval '10 minutes' and a.attempts + 1 > p_limit
                         then stamp + make_interval(mins => 10 * (1 << least(a.penalties, 6)))
                         else a.blocked_until end
  where a.blocked_until <= stamp
  returning blocked_until <= stamp into allowed;
  return coalesce(allowed, false);
end;
$$;
revoke all on function private.use_tracking_attempt(bytea,integer) from public, anon, authenticated;

create function private.track_order_verified(p_code text, p_phone text, p_country text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  code text := upper(trim(left(p_code, 64)));
  requested_phone text := private.order_phone_e164(trim(left(p_phone, 32)), p_country);
  headers jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  ip text := coalesce(nullif(left(headers->>'cf-connecting-ip', 64), ''), 'unknown');
  tracked_id uuid;
  tracked_status text;
begin
  if code is null or code !~ '^(ESPOZA-[A-HJ-NP-Z2-9]{8}|[A-F0-9]{8}(-[A-F0-9]{4}){3}-[A-F0-9]{12})$'
     or requested_phone is null then return null; end if;
  if not private.use_tracking_attempt(sha256(convert_to('ip:' || ip, 'UTF8')), 60) then return null; end if;
  if not private.use_tracking_attempt(sha256(convert_to('code:' || code, 'UTF8')), 8) then return null; end if;
  if random() < 0.01 then
    delete from private.order_tracking_attempts where window_start < now() - interval '2 days';
  end if;

  select o.id, o.status into tracked_id, tracked_status
  from private.order_checkout_details d join public.orders o on o.id = d.order_id
  where (d.public_tracking_code = code
         or d.tracking_code = case when left(code, 7) <> 'ESPOZA-' then code::uuid end)
    -- Older orders sometimes store a local number without a country field.
    and private.order_phone_e164(trim(o.phone), coalesce(d.country_code, left(requested_phone, 4))) = requested_phone;
  if tracked_id is null then return null; end if;
  return jsonb_build_object('status', tracked_status, 'history', coalesce((
    select jsonb_agg(jsonb_build_object('status', h.status, 'changed_at', h.changed_at) order by h.id)
    from private.order_status_history h where h.order_id = tracked_id
  ), '[]'::jsonb));
end;
$$;

create function public.espoza_track_order_verified(p_code text, p_phone text, p_country text)
returns jsonb language sql security invoker set search_path = ''
return private.track_order_verified(p_code, p_phone, p_country);
revoke execute on function private.track_order_verified(text,text,text),
  public.espoza_track_order_verified(text,text,text) from public, anon, authenticated;
grant execute on function private.track_order_verified(text,text,text),
  public.espoza_track_order_verified(text,text,text) to anon, authenticated;
revoke execute on function public.espoza_track_order(uuid), private.track_order(uuid) from public, anon, authenticated;

create or replace function private.checkout_order(p_request_id uuid, p_order jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  saved_id uuid;
  saved_code text;
  saved_number bigint;
  canonical_phone text;
  saved_created_at timestamptz;
begin
  canonical_phone := private.order_phone_e164(trim(p_order->>'phone'), p_order->>'country_code');
  if canonical_phone is null then
    raise exception using errcode = '22023', message = 'Invalid phone number.';
  end if;
  p_order := p_order || jsonb_build_object('phone', canonical_phone, 'country_code', left(canonical_phone,4));
  saved_id := private.create_checkout_order_once(p_request_id, p_order - 'first_touch' - 'last_touch' - 'language');
  insert into private.order_checkout_details(order_id, country_code, city, email, first_touch, last_touch, language)
  values (saved_id, nullif(p_order->>'country_code',''), nullif(p_order->>'city',''), nullif(p_order->>'email',''),
          nullif(p_order->>'first_touch',''), nullif(p_order->>'last_touch',''), coalesce(nullif(p_order->>'language',''),'ar'))
  on conflict (order_id) do nothing;

  select details.public_tracking_code, details.order_number, orders.created_at into strict saved_code, saved_number, saved_created_at
  from public.orders as orders
  join private.order_checkout_details as details on details.order_id = orders.id
  where orders.id = saved_id;

  return jsonb_build_object('id', saved_id, 'tracking_code', saved_code, 'order_number', saved_number, 'created_at', saved_created_at);
end;
$$;

create or replace function private.admin_checkout_details(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select (to_jsonb(details) - 'public_tracking_code') || jsonb_build_object('tracking_code', details.public_tracking_code)
  from private.order_checkout_details as details
  where details.order_id = p_order_id and private.is_admin()
);

create or replace function private.customer_order_receipt(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select jsonb_build_object(
    'id', orders.id,
    'created_at', orders.created_at,
    'tracking_code', details.public_tracking_code, 'order_number', details.order_number,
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
    'tracking_code',case when claimed.channel='email' then details.public_tracking_code end,
    'language',details.language
  )), '[]'::jsonb) into payload
  from claimed join private.order_checkout_details details on details.order_id=claimed.order_id;
  return payload;
end;
$$;

notify pgrst, 'reload schema';
commit;
