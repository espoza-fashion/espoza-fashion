alter table private.order_checkout_details add column language text not null default 'ar'
  check (language in ('ar','en','he'));

create table private.order_notification_outbox (
  order_id uuid not null references public.orders(id) on delete cascade,
  channel text not null check (channel in ('telegram','email')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  lease_token uuid,
  lease_until timestamptz,
  sent_at timestamptz,
  failed_at timestamptz,
  primary key(order_id,channel)
);

create index pending_order_notifications_idx on private.order_notification_outbox(next_attempt_at)
  where sent_at is null and failed_at is null;
alter table private.order_notification_outbox enable row level security;
revoke all on private.order_notification_outbox from public, anon, authenticated;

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

create function private.queue_checkout_notifications()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not exists(select 1 from private.checkout_requests where order_id = new.order_id) then return new; end if;
  insert into private.order_notification_outbox(order_id,channel) values (new.order_id,'telegram');
  if new.email is not null then
    insert into private.order_notification_outbox(order_id,channel) values (new.order_id,'email');
  end if;
  return new;
end;
$$;

revoke execute on function private.queue_checkout_notifications() from public, anon, authenticated;
create trigger queue_checkout_notifications after insert on private.order_checkout_details
for each row execute function private.queue_checkout_notifications();

create function public.espoza_claim_order_notifications(p_channels text[])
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

create function public.espoza_finish_order_notification(p_id uuid,p_channel text,p_lease uuid,p_sent boolean,p_retry boolean)
returns void language sql security definer set search_path = ''
begin atomic
  update private.order_notification_outbox
  set sent_at=case when p_sent then now() end,
      failed_at=case when not p_sent and (not p_retry or attempts>=5) then now() end,
      next_attempt_at=now()+greatest(1,attempts)*interval '5 minutes',
      lease_token=null,
      lease_until=null
  where order_id=p_id and channel=p_channel and lease_token=p_lease;
end;

revoke execute on function public.espoza_claim_order_notifications(text[]),
  public.espoza_finish_order_notification(uuid,text,uuid,boolean,boolean) from public,anon,authenticated;
grant execute on function public.espoza_claim_order_notifications(text[]),
  public.espoza_finish_order_notification(uuid,text,uuid,boolean,boolean) to service_role;

do $$
begin
  if exists(select 1 from pg_extension where extname='pg_cron')
    and exists(select 1 from pg_extension where extname='pg_net') and to_regclass('vault.decrypted_secrets') is not null then
    perform cron.schedule('espoza-order-notifications','* * * * *',$schedule$
      select net.http_post(
        url := decrypted_secret::jsonb->>'url',
        headers := jsonb_build_object('Content-Type','application/json','X-Espoza-Dispatch-Token',decrypted_secret::jsonb->>'token'),
        body := '{}'::jsonb, timeout_milliseconds := 55000
      )
      from vault.decrypted_secrets
      where name='espoza_order_notification_dispatch'
        and decrypted_secret::jsonb->>'url' ~ '^https://[a-z0-9]+\.supabase\.co/functions/v1/espoza-order-notifications$'
        and length(decrypted_secret::jsonb->>'token')>=32
    $schedule$);
  end if;
end;
$$;
notify pgrst, 'reload schema';
