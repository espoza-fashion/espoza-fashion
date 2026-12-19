-- Never accept or persist draft text. Anonymous views require the existing guest capability.
create unlogged table private.support_presence (
 thread_key uuid not null,
 guest boolean not null,
 team boolean not null,
 expires_at timestamptz not null,
 primary key(thread_key,guest,team)
);
alter table private.support_presence enable row level security;
revoke all on private.support_presence from public,anon,authenticated;

create function private.support_presence_state(target uuid,is_guest boolean,secret text,typing boolean)
returns integer language plpgsql security definer set search_path='' as $$
declare
 is_team boolean:=secret is null and coalesce(private.is_admin(),false);
 remaining integer;
begin
 if target is null or is_guest is null then raise insufficient_privilege; end if;
 if is_guest then
  if not exists(select 1 from private.guest_threads t where t.customer=target and
    (is_team or (secret ~ '^[a-f0-9]{64}$' and t.proof=sha256(convert_to(secret,'UTF8')) and t.updated_at>now()-interval '7 days')))
   then raise insufficient_privilege; end if;
 elsif not (is_team or auth.uid() is not distinct from target)
  or not exists(select 1 from public.support_threads where customer=target)
  then raise insufficient_privilege;
 end if;
 if typing is true then
  insert into private.support_presence(thread_key,guest,team,expires_at)
   values(target,is_guest,is_team,clock_timestamp()+interval '6 seconds')
   on conflict(thread_key,guest,team) do update set expires_at=excluded.expires_at
   where private.support_presence.expires_at<clock_timestamp()+interval '5 seconds';
 elsif typing is false then
  delete from private.support_presence where thread_key=target and guest=is_guest and team=is_team;
 end if;
 select ceil(extract(epoch from (expires_at-clock_timestamp())))::integer into remaining
  from private.support_presence where thread_key=target and guest=is_guest and team<>is_team;
 return least(6,greatest(0,coalesce(remaining,0)));
end;
$$;
create function public.espoza_support_presence(target uuid,is_guest boolean,secret text default null,typing boolean default null)
returns integer language sql security invoker set search_path=''
return private.support_presence_state(target,is_guest,secret,typing);
revoke all on function private.support_presence_state(uuid,boolean,text,boolean),public.espoza_support_presence(uuid,boolean,text,boolean) from public,anon,authenticated;
grant execute on function private.support_presence_state(uuid,boolean,text,boolean),public.espoza_support_presence(uuid,boolean,text,boolean) to anon,authenticated;
select cron.schedule('espoza-expired-typing','*/5 * * * *',$job$delete from private.support_presence where expires_at<now()$job$);
notify pgrst,'reload schema';
