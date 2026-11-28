create table private.store_visits_daily (
  day_utc date not null,
  channel text not null,
  visits bigint not null,
  product_views bigint not null,
  carts bigint not null,
  checkouts bigint not null,
  primary key(day_utc,channel)
);

alter table private.store_visits_daily enable row level security;
revoke all on private.store_visits_daily from public, anon, authenticated;

create function private.compact_store_visits()
returns void language sql security definer set search_path = ''
begin atomic
  with expired as (
    delete from private.store_visit_sessions
    where started_at < (((now() at time zone 'UTC')::date - 90)::timestamp at time zone 'UTC')
    returning *
  )
  insert into private.store_visits_daily(day_utc,channel,visits,product_views,carts,checkouts)
  select (started_at at time zone 'UTC')::date, channel, count(*), count(*) filter (where viewed),
    count(*) filter (where added), count(*) filter (where checkout)
  from expired group by 1,2
  on conflict (day_utc,channel) do update
  set visits = store_visits_daily.visits + excluded.visits,
      product_views = store_visits_daily.product_views + excluded.product_views,
      carts = store_visits_daily.carts + excluded.carts,
      checkouts = store_visits_daily.checkouts + excluded.checkouts;
end;

revoke execute on function private.compact_store_visits() from public, anon, authenticated;

create or replace function private.store_source_report(p_from timestamptz, p_until timestamptz)
returns jsonb language sql stable security definer set search_path = ''
return (
  with visit_rows as (
    select channel, count(*) visits, count(*) filter (where viewed) product_views,
           count(*) filter (where added) carts, count(*) filter (where checkout) checkouts
    from private.store_visit_sessions
    where started_at >= p_from and started_at < p_until
    group by channel
    union all
    select channel, visits, product_views, carts, checkouts
    from private.store_visits_daily
    where day_utc >= (p_from at time zone 'UTC')::date and day_utc < (p_until at time zone 'UTC')::date
  ), visits as (
    select channel,sum(visits) visits,sum(product_views) product_views,sum(carts) carts,sum(checkouts) checkouts
    from visit_rows group by channel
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

do $$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('espoza-compact-store-visits','20 3 * * *','select private.compact_store_visits()');
  end if;
end;
$$;
notify pgrst, 'reload schema';
