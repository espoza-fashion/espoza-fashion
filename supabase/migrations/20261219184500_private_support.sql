-- Realtime exposes only thread state. Message bodies are read through a scoped RPC.
create table public.support_threads(
 customer uuid primary key references auth.users(id) on delete cascade,
 updated_at timestamptz not null default now(),
 customer_seen bigint not null default 0,
 team_seen bigint not null default 0,
 last_id bigint not null default 0
);
create index support_recent on public.support_threads(updated_at desc);
alter table public.support_threads enable row level security;
revoke all on public.support_threads from public,anon,authenticated;
grant select on public.support_threads to authenticated;
create policy support_participants on public.support_threads for select to authenticated
 using (customer=(select auth.uid()) or (select private.is_admin()));
alter publication supabase_realtime add table public.support_threads;

create table private.support_messages(
 id bigint generated always as identity primary key,
 customer uuid not null references public.support_threads(customer) on delete cascade,
 actor uuid not null,
 staff boolean not null,
 request_id uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 message text not null check(length(trim(message)) between 1 and 1200),
 product_id uuid references public.products(id) on delete set null,
 unique(actor,request_id)
);
create index support_history on private.support_messages(customer,id desc);
create index support_rate on private.support_messages(actor,created_at desc);
create table private.support_access(
 actor uuid not null,customer uuid not null,accessed_at timestamptz not null default now(),
 primary key(actor,customer)
);
alter table private.support_messages enable row level security;
alter table private.support_access enable row level security;
revoke all on private.support_messages,private.support_access from public,anon,authenticated;
create trigger support_message_push after insert on private.support_messages
 for each row execute function private.enqueue_admin_activity_push();

create function private.support_action(target uuid,action text,request_id uuid,message text,product uuid,cursor_id bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor_id uuid:=auth.uid();
 team boolean:=coalesce(private.is_admin(),false);
 prior private.support_messages%rowtype;
 msg_id bigint;
begin
 if actor_id is null or target is null or (not team and actor_id<>target)
 then raise insufficient_privilege; end if;
 if action='send' then
  if request_id is null or message is null or length(trim(message)) not between 1 and 1200
   or (not team and product is not null) then raise exception 'Invalid message'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor_id::text,17));
  select * into prior from private.support_messages m where m.actor=actor_id and m.request_id=support_action.request_id;
  if found then
   if prior.customer<>target or prior.staff<>team or prior.message<>message or prior.product_id is distinct from product
    then raise exception 'Request conflict'; end if;
   return to_jsonb(prior.id);
  end if;
  if (select count(*) from private.support_messages m where m.actor=actor_id and m.created_at>now()-interval '1 minute')>=20
    then raise exception 'Rate limit'; end if;
  if team and not exists(select 1 from public.support_threads t where t.customer=target)
   then raise exception 'Customer must start conversation'; end if;
  if product is not null and not exists(select 1 from public.products p where p.id=product and p.active and p.archived_at is null)
   then raise exception 'Product unavailable'; end if;
  insert into public.support_threads(customer) values(target) on conflict do nothing;
  perform 1 from public.support_threads where customer=target for update;
  insert into private.support_messages(customer,actor,staff,request_id,message,product_id)
   values(target,actor_id,team,request_id,message,product) returning id into msg_id;
  update public.support_threads set updated_at=clock_timestamp(),last_id=msg_id where customer=target;
  return to_jsonb(msg_id);
 elsif action='seen' then
  if not exists(select 1 from private.support_messages m where m.customer=target and m.id=cursor_id and m.staff<>team)
    then raise exception 'Invalid receipt'; end if;
  if team then
   update public.support_threads set team_seen=cursor_id where customer=target and team_seen<cursor_id;
  else
   update public.support_threads set customer_seen=cursor_id where customer=target and customer_seen<cursor_id;
  end if;
  return 'true'::jsonb;
 elsif action='history' then
  if team then
   insert into private.support_access(actor,customer) values(actor_id,target)
    on conflict(actor,customer) do update set accessed_at=now()
    where private.support_access.accessed_at<now()-interval '5 minutes';
  end if;
  return (select coalesce(jsonb_agg(x order by x.id),'[]'::jsonb) from (
   select m.id,m.created_at,m.message,m.staff,
   case when p.id is not null then jsonb_build_object('id',p.id,'name',p.name,'price',p.price,
    'sizes',(select jsonb_agg(jsonb_build_object('size',s.size,'stock',s.stock)) from public.product_sizes s where s.product_id=p.id))
    end product_card
   from private.support_messages m left join public.products p on p.id=m.product_id and p.active and p.archived_at is null
   where m.customer=target and (cursor_id is null or m.id<cursor_id)
   order by m.id desc limit 50) x);
 end if;
 raise exception 'Unknown operation';
end;
$$;
create function public.espoza_support(target uuid,action text,request_id uuid default null,message text default null,product uuid default null,cursor_id bigint default null)
returns jsonb language sql security invoker set search_path=''
return private.support_action(target,action,request_id,message,product,cursor_id);
revoke all on function private.support_action(uuid,text,uuid,text,uuid,bigint),public.espoza_support(uuid,text,uuid,text,uuid,bigint) from public,anon,authenticated;
grant execute on function private.support_action(uuid,text,uuid,text,uuid,bigint),public.espoza_support(uuid,text,uuid,text,uuid,bigint) to authenticated;
notify pgrst,'reload schema';
