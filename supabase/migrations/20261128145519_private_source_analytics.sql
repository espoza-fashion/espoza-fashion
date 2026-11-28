create table private.store_visit_sessions (
  session_id uuid primary key,
  channel text not null check (channel in ('instagram','facebook','whatsapp','tiktok','snapchat','google','direct','other')),
  started_at timestamptz not null default now(),
  viewed boolean not null default false,
  added boolean not null default false,
  checkout boolean not null default false
);

create index store_visit_sessions_started_at_idx on private.store_visit_sessions(started_at);
alter table private.store_visit_sessions enable row level security;
revoke all on private.store_visit_sessions from public, anon, authenticated;

create function private.record_store_visit(p_session_id uuid, p_channel text, p_event text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(private.is_admin(), false) then return; end if;
  if p_event is null or p_event not in ('visit','product','cart','checkout') then
    raise exception using errcode = '22023', message = 'Unknown store event.';
  end if;
  insert into private.store_visit_sessions(session_id, channel, viewed, added, checkout)
  values (p_session_id, p_channel, p_event = 'product', p_event = 'cart', p_event = 'checkout')
  on conflict (session_id) do update
  set viewed = store_visit_sessions.viewed or excluded.viewed,
      added = store_visit_sessions.added or excluded.added,
      checkout = store_visit_sessions.checkout or excluded.checkout
  where (excluded.viewed and not store_visit_sessions.viewed)
     or (excluded.added and not store_visit_sessions.added)
     or (excluded.checkout and not store_visit_sessions.checkout);
end;
$$;

create function public.espoza_record_visit(p_session_id uuid, p_channel text, p_event text)
returns void language sql security invoker set search_path = ''
return private.record_store_visit(p_session_id, p_channel, p_event);

create function private.store_source_report(p_from timestamptz, p_until timestamptz)
returns jsonb language sql stable security definer set search_path = ''
return (
  with visits as (
    select channel, count(*) visits, count(*) filter (where viewed) product_views,
           count(*) filter (where added) carts, count(*) filter (where checkout) checkouts
    from private.store_visit_sessions
    where started_at >= p_from and started_at < p_until
    group by channel
  ), orders as (
    select coalesce(details.last_touch,'unattributed') channel, count(*) orders,
           coalesce(sum(o.total) filter (where o.status = 'completed'),0) sales
    from public.orders as o
    left join private.order_checkout_details as details on details.order_id = o.id
    where o.created_at >= p_from and o.created_at < p_until and o.status is distinct from 'cancelled'
    group by coalesce(details.last_touch,'unattributed')
  )
  select coalesce(jsonb_agg(jsonb_build_object('channel', channel, 'visits', coalesce(visits.visits,0),
    'product_views', coalesce(visits.product_views,0), 'carts', coalesce(visits.carts,0), 'checkouts', coalesce(visits.checkouts,0),
    'orders', coalesce(orders.orders,0), 'sales', coalesce(orders.sales,0)) order by channel), '[]'::jsonb)
  from visits full outer join orders using(channel)
  where private.is_admin()
);

create function public.espoza_source_report(p_from timestamptz, p_until timestamptz)
returns jsonb language sql stable security invoker set search_path = ''
return private.store_source_report(p_from, p_until);

revoke execute on function private.record_store_visit(uuid,text,text), public.espoza_record_visit(uuid,text,text),
  private.store_source_report(timestamptz,timestamptz), public.espoza_source_report(timestamptz,timestamptz)
  from public, anon, authenticated;
grant execute on function private.record_store_visit(uuid,text,text), public.espoza_record_visit(uuid,text,text) to anon, authenticated;
grant execute on function private.store_source_report(timestamptz,timestamptz), public.espoza_source_report(timestamptz,timestamptz) to authenticated;
notify pgrst, 'reload schema';
