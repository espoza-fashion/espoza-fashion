-- One-shot condition -> internal notification. No user SQL, HTTP targets, loops,
-- customer messaging or order mutations. Never infer ownership from membership.
create table private.workflow_jobs (
 id uuid primary key, creator uuid not null, created_at timestamptz not null default now(),
 rule text not null check(rule in ('reminder','orders','low','tasks')),
 threshold integer not null check(threshold between 1 and 99999),
 title text not null check(length(trim(title)) between 1 and 100),
 team boolean not null, approved_by uuid,
 due_at timestamptz not null, next_at timestamptz not null,
 state text not null check(state in ('pending','ready','waiting','claimed','accepted','partial','skipped','cancelled','failed','unknown')),
 attempts integer not null default 0, matched integer, started_at timestamptz,finished_at timestamptz,
 issue text, dispatched_at timestamptz
);
create index alert_due on private.workflow_jobs(next_at) where state in ('ready','waiting','claimed');
create index alert_creator on private.workflow_jobs(creator,created_at desc);
create table private.push_receipts(
 token uuid primary key,kind text not null check(kind in ('test','new-order','admin-activity','reminder')),
 started_at timestamptz not null default now(),accepted_at timestamptz,clicked_at timestamptz,failed_at timestamptz
);
create index push_age on private.push_receipts(started_at);
alter table private.workflow_jobs enable row level security;
alter table private.push_receipts enable row level security;
revoke all on private.workflow_jobs,private.push_receipts from public,anon,authenticated;
create trigger espoza_admin_activity after insert or update on private.workflow_jobs for each row execute function private.record_admin_activity();

create function private.alert_count(rule text) returns integer
language plpgsql stable security definer set search_path='' as $$
begin
 case rule
 when 'reminder' then return 1;
 when 'orders' then return (select count(*) from public.orders where status='new');
 when 'low' then return (select count(*) from public.product_sizes s join public.products p on p.id=s.product_id where s.stock between 0 and 2 and p.active and p.archived_at is null);
 when 'tasks' then return (select count(*) from public.admin_work where kind='task' and state='draft' and due_at<now());
 else raise exception 'Unsupported condition';
 end case;
end;
$$;
revoke all on function private.alert_count(text) from public,anon,authenticated;

create function private.alert_control(op text,job uuid,config jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 owner_ok boolean;
 j private.workflow_jobs%rowtype;
 due timestamptz;
 amount integer;
 limit_n integer;
 shared boolean;
begin
 if actor is null or private.is_admin() is not true then raise insufficient_privilege; end if;
 select exists(select 1 from auth.users u where u.id=actor and u.raw_app_meta_data->>'espoza_role'='owner') into owner_ok;
 if op='list' then
  return jsonb_build_object('owner',owner_ok,'checked_at',now(),
   'scheduled',exists(select from cron.job where jobname='espoza-alert-tick' and active),
   'jobs',(select jsonb_agg(x) from (select id,title,rule,threshold,due_at,team,state,attempts,matched,issue,
    creator=actor mine,started_at,finished_at,
    round(extract(epoch from finished_at-started_at)*1000) duration_ms
    from private.workflow_jobs where creator=actor or team order by created_at desc limit 100) x),
   'counts',(select jsonb_build_object('attempts',count(*),'accepted',count(accepted_at),'clicked',count(clicked_at),'failed',count(failed_at))
    from private.push_receipts where started_at>=now()-interval '30 days'));
 end if;
 if op in ('test','save') then
  if config is null or jsonb_typeof(config)<>'object' or
    config-array['rule','threshold','title','due','team']::text[]<>'{}'::jsonb then raise exception 'Invalid configuration'; end if;
  limit_n:=(config->>'threshold')::integer;
  if limit_n is null or limit_n not between 1 and 99999 or (config->>'rule'='reminder' and limit_n<>1) then raise exception 'Invalid threshold';end if;
  amount:=private.alert_count(config->>'rule');
  if op='test' then return jsonb_build_object('matched',amount,'pass',amount>=limit_n);end if;
  due:=(config->>'due')::timestamptz;
  shared:=(config->>'team')::boolean;
  if job is null or due is null or due<=now() or due>now()+interval '365 days' then raise exception 'Invalid date';end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,35));
  if (select count(*) from private.workflow_jobs where creator=actor and state in ('ready','waiting','pending'))>=100 then raise exception 'Limit reached';end if;
  insert into private.workflow_jobs(id,creator,rule,threshold,title,team,due_at,next_at,state)
  values(job,actor,config->>'rule',limit_n,trim(config->>'title'),shared,due,due,case when shared then 'pending' else 'ready' end)
  on conflict(id) do nothing;
  if not exists(select 1 from private.workflow_jobs x where x.id=job and x.creator=actor and x.rule=config->>'rule' and x.title=trim(config->>'title') and x.threshold=limit_n and x.team=shared and x.due_at=due) then raise exception 'Conflict';end if;
  return to_jsonb(job);
 end if;
 select * into strict j from private.workflow_jobs where id=job for update;
 if op='approve' and owner_ok and j.team and j.state='pending' and j.due_at>now() then
  update private.workflow_jobs set approved_by=actor,state='ready' where id=job;
 elsif op='cancel' and (actor=j.creator or (j.team and owner_ok)) and j.state in ('pending','ready','waiting') then
  update private.workflow_jobs set state='cancelled',finished_at=now() where id=job;
 else raise insufficient_privilege;end if;
 return to_jsonb(job);
end;
$$;
create function public.espoza_alert_control(op text,job uuid default null,config jsonb default null)
returns jsonb language sql security invoker set search_path=''
return private.alert_control(op,job,config);
revoke all on function private.alert_control(text,uuid,jsonb),public.espoza_alert_control(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function private.alert_control(text,uuid,jsonb),public.espoza_alert_control(text,uuid,jsonb) to authenticated;

create function private.alert_tick() returns void
language plpgsql security definer set search_path='' as $$
declare j private.workflow_jobs%rowtype; token text; n integer;
begin
 update private.workflow_jobs set state='cancelled',issue='expired',finished_at=now() where state='pending' and due_at<=now();
 for j in select * from private.workflow_jobs where state in ('ready','waiting','claimed') and next_at<=now()
   order by next_at limit 30 for update skip locked loop
  if j.state='claimed' or j.attempts>=3 then
   update private.workflow_jobs set state=case when j.state='claimed' then 'unknown' else 'failed' end,
    issue=case when j.state='claimed' then 'no_confirmation' else 'dispatch' end,finished_at=clock_timestamp() where id=j.id;
   continue;
  end if;
  begin
   if not exists(select from public.admin_users where user_id=j.creator)
    or (j.team and not exists(select from public.admin_users a join auth.users u on u.id=a.user_id where a.user_id=j.approved_by and u.raw_app_meta_data->>'espoza_role'='owner')) then
    update private.workflow_jobs set state='cancelled',issue='permission',finished_at=clock_timestamp() where id=j.id;
    continue;
   end if;
   n:=coalesce(j.matched,private.alert_count(j.rule));
   if n<j.threshold then
    update private.workflow_jobs set state='skipped',matched=n,started_at=now(),finished_at=clock_timestamp() where id=j.id;
    continue;
   end if;
   select decrypted_secret into strict token from vault.decrypted_secrets where name='espoza_admin_push_dispatch';
   perform net.http_post(url:='https://opqbcfxqtmyebxsafeea.supabase.co/functions/v1/espoza-admin-push',
    headers:=jsonb_build_object('Content-Type','application/json','X-Espoza-Push-Token',token),
    body:=jsonb_build_object('type','scheduled','job',j.id),timeout_milliseconds:=15000);
   update private.workflow_jobs set state='waiting',attempts=attempts+1,matched=n,issue=null,
    started_at=coalesce(started_at,now()),next_at=now()+make_interval(mins=>2*(j.attempts+1)) where id=j.id;
  exception when others then
   update private.workflow_jobs set state='waiting',attempts=attempts+1,issue='dispatch',
    started_at=coalesce(started_at,now()),next_at=now()+make_interval(mins=>2*(j.attempts+1)) where id=j.id;
  end;
 end loop;
end;
$$;
revoke all on function private.alert_tick() from public,anon,authenticated;
create function public.espoza_alert_worker(op text,key_id uuid,detail text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j private.workflow_jobs%rowtype;
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 if op='claim' then
  update private.workflow_jobs w set state='claimed',dispatched_at=clock_timestamp(),next_at=now()+interval '5 minutes'
  where w.id=key_id and w.state='waiting' and w.issue is null and exists(select from public.admin_users where user_id=w.creator)
   and (not w.team or exists(select from public.admin_users a join auth.users u on u.id=a.user_id where a.user_id=w.approved_by and u.raw_app_meta_data->>'espoza_role'='owner'))
  returning * into j;
  if not found then return null;end if;
  return jsonb_build_object('recipient',case when j.team then null else j.creator end,'rule',j.rule);
 elsif op='finish' and detail in ('accepted','partial','failed','no_subscribers') then
  update private.workflow_jobs set state=case when detail='no_subscribers' then 'failed' else detail end,
   issue=case when detail='no_subscribers' then detail when detail in ('failed','partial') then 'provider' end,
   finished_at=clock_timestamp() where id=key_id and state='claimed';
 elsif op='attempt' then
  insert into private.push_receipts(token,kind) values(key_id,detail);
 elsif op='accepted' then
  update private.push_receipts set accepted_at=now() where token=key_id and accepted_at is null;
 elsif op='failed' then
  update private.push_receipts set failed_at=now() where token=key_id and failed_at is null;
 elsif op='clicked' then
  update private.push_receipts set clicked_at=now() where token=key_id and clicked_at is null;
 else raise exception 'Unknown operation'; end if;
 return 'true'::jsonb;
end;
$$;
revoke all on function public.espoza_alert_worker(text,uuid,text) from public,anon,authenticated;
grant execute on function public.espoza_alert_worker(text,uuid,text) to service_role;
select cron.schedule('espoza-alert-tick','* * * * *',$job$select private.alert_tick()$job$);
select cron.schedule('espoza-alert-retention','30 2 * * *',$job$delete from private.push_receipts where started_at<now()-interval '30 days'$job$);
notify pgrst,'reload schema';
