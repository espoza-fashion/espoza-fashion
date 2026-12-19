-- Only approved labels and live product IDs, no free text, accounts or raw URLs.
create table private.shop_signals(
 sid uuid not null,
 event text not null,
 label text not null,
 first_at timestamptz not null default clock_timestamp(),
 primary key(sid,event,label)
);
create index signals_age on private.shop_signals(first_at);
alter table private.shop_signals enable row level security;
revoke all on private.shop_signals from public,anon,authenticated;
create function private.capture_shop_signal(sid uuid,event text,label text,consent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if consent is not true or sid is null or event is null or label is null or length(label)>36
 or coalesce(private.is_admin(),false) then return; end if;
 if event in ('search','empty') then
  if label not in ('dress','set','jacket','pants','shirt','skirt','black','white','red','blue','green','other') then return; end if;
 elsif event in ('view','cart') then
  if not exists(select 1 from public.products p where p.id::text=label and p.active and p.archived_at is null) then return; end if;
 elsif event in ('start','checkout','order') then
  if label<>'store' then return; end if;
 elsif event='zone' then
  if label not in ('catalog','filters','categories','gallery') then return; end if;
 else return;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(sid::text,21));
 if (select count(*) from private.shop_signals s where s.sid=capture_shop_signal.sid)>=200 then return; end if;
 insert into private.shop_signals(sid,event,label) values(sid,event,label) on conflict do nothing;
end;
$$;
create function public.espoza_shop_signal(sid uuid,event text,label text,consent boolean)
returns void language sql security invoker set search_path=''
return private.capture_shop_signal(sid,event,label,consent);
create function private.shop_insights(days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare start_at timestamptz;
begin
 if private.is_admin() is not true then raise insufficient_privilege; end if;
 if days is null or days not in (1,7,30) then raise exception 'Unsupported period'; end if;
 start_at:=now()-make_interval(days=>days);
 return (
 with recent as (select * from private.shop_signals where first_at>=start_at),
 steps as (select sid,min(first_at) filter(where event='start') started,
  min(first_at) filter(where event='view') viewed,min(first_at) filter(where event='cart') added,
  min(first_at) filter(where event='checkout') reviewed,min(first_at) filter(where event='order') ordered
  from recent group by sid),
 funnel as (select count(started) visits,count(*) filter(where viewed>=started) views,
 count(*) filter(where viewed>=started and added>=viewed) carts,
 count(*) filter(where viewed>=started and added>=viewed and reviewed>=added) checkouts,
 count(*) filter(where viewed>=started and added>=viewed and reviewed>=added and ordered>=reviewed) orders from steps),
 grouped as (select event,label,count(*) n from recent group by event,label order by count(*) desc)
 select jsonb_build_object('since',start_at,'until',now(),'funnel',(select to_jsonb(f) from funnel f),
 'groups',(select jsonb_agg(g) from grouped g)));
end;
$$;
create function public.espoza_shop_insights(days integer) returns jsonb
language sql stable security invoker set search_path=''
return private.shop_insights(days);
revoke all on function private.capture_shop_signal(uuid,text,text,boolean),public.espoza_shop_signal(uuid,text,text,boolean),
 private.shop_insights(integer),public.espoza_shop_insights(integer) from public,anon,authenticated;
grant execute on function private.capture_shop_signal(uuid,text,text,boolean),public.espoza_shop_signal(uuid,text,text,boolean) to anon,authenticated;
grant execute on function private.shop_insights(integer),public.espoza_shop_insights(integer) to authenticated;
-- Retention job applies solely to the newly created opt-in signal table.
select cron.schedule('espoza-signal-retention','12 2 * * *',$job$delete from private.shop_signals where first_at<now()-interval '30 days'$job$);
notify pgrst,'reload schema';
