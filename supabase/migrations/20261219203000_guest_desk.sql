-- Guests have no Auth identity, customer profile or access to account APIs.
create table private.guest_threads(
 customer uuid primary key default gen_random_uuid(),
 proof bytea not null unique check(octet_length(proof)=32),
 updated_at timestamptz not null default now(),
 customer_seen bigint not null default 0, team_seen bigint not null default 0,
 last_id bigint not null default 0
);
create index guest_recent on private.guest_threads(updated_at desc);
create table private.guest_messages(
 id bigint generated always as identity primary key,
 customer uuid not null references private.guest_threads(customer) on delete cascade,
 staff boolean not null, request_id uuid not null, created_at timestamptz not null default clock_timestamp(),
 message text not null check(length(trim(message)) between 1 and 1200),
 product_id uuid references public.products(id) on delete set null,
 unique(customer,staff,request_id)
);
create index guest_history on private.guest_messages(customer,id desc);
create table private.guest_files(
 customer uuid not null references private.guest_threads(customer) on delete cascade,
 staff boolean not null,ticket uuid not null,
 object_key uuid not null default gen_random_uuid() unique,
 mime text not null check(mime in ('image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/webm','audio/mp4','audio/ogg')),
 created_at timestamptz not null default clock_timestamp(),
 message_id bigint unique references private.guest_messages(id) on delete cascade,
 primary key(customer,staff,ticket)
);
alter table private.guest_threads enable row level security;
alter table private.guest_messages enable row level security;
alter table private.guest_files enable row level security;
revoke all on private.guest_threads,private.guest_messages,private.guest_files from public,anon,authenticated;
create trigger guest_push after insert on private.guest_messages for each row execute function private.enqueue_admin_activity_push();

-- Only the challenge-verifying Edge Function may create a guest conversation.
create function public.espoza_begin_guest(proof_hex text) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if auth.role() is distinct from 'service_role' or proof_hex is null or proof_hex !~ '^[a-f0-9]{64}$'
 then raise insufficient_privilege; end if;
 insert into private.guest_threads(proof) values(decode(proof_hex,'hex')) on conflict do nothing;
 select customer into strict result from private.guest_threads where proof=decode(proof_hex,'hex');
 return result;
end;
$$;
revoke all on function public.espoza_begin_guest(text) from public,anon,authenticated;
grant execute on function public.espoza_begin_guest(text) to service_role;

create function private.guest_desk(target uuid,action text,secret text,request_id uuid,message text,product uuid,cursor_id bigint,mime text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 team boolean:=secret is null and coalesce(private.is_admin(),false);
 t private.guest_threads%rowtype;
 f private.guest_files%rowtype;
 msg_id bigint;
begin
 if action='inbox' and team then
  return (select coalesce(jsonb_agg(x),'[]'::jsonb) from (
   select customer,updated_at,last_id,team_seen,customer_seen,true guest from private.guest_threads
   where last_id>0 order by updated_at desc limit 500) x);
 end if;
 if not team and (secret is null or secret !~ '^[0-9a-f]{64}$') then raise insufficient_privilege; end if;
 select * into t from private.guest_threads g where g.customer=target and
  (team or (g.proof=sha256(convert_to(secret,'UTF8')) and g.updated_at>now()-interval '7 days'));
 if not found then raise insufficient_privilege; end if;
 if action='state' then return to_jsonb(t)-'proof'; end if;
 if action='history' then
  if team then
   insert into private.support_access(actor,customer) values(auth.uid(),target)
    on conflict(actor,customer) do update set accessed_at=now()
    where private.support_access.accessed_at<now()-interval '5 minutes';
  end if;
  return (select coalesce(jsonb_agg(x order by x.id),'[]'::jsonb) from (
   select m.id,m.created_at,m.message,m.staff,case when p.id is not null then
    jsonb_build_object('id',p.id,'name',p.name,'price',p.price,'sizes',
     (select jsonb_agg(jsonb_build_object('size',s.size,'stock',s.stock)) from public.product_sizes s where s.product_id=p.id)) end product_card
   from private.guest_messages m left join public.products p on p.id=m.product_id and p.active and p.archived_at is null
   where m.customer=target and (cursor_id is null or m.id<cursor_id) order by m.id desc limit 50) x);
 end if;
 if action='seen' then
  if not exists(select 1 from private.guest_messages m where m.customer=target and m.id=cursor_id and m.staff<>team)
  then raise exception 'Invalid receipt'; end if;
  if team then update private.guest_threads set team_seen=cursor_id where customer=target and team_seen<cursor_id;
  else update private.guest_threads set customer_seen=cursor_id where customer=target and customer_seen<cursor_id; end if;
  return 'true'::jsonb;
 end if;
 if action='download' then
  select * into strict f from private.guest_files x where x.customer=target and x.message_id=cursor_id;
  return jsonb_build_object('key',f.object_key,'type',f.mime);
 end if;
 if action is null or action not in ('reserve','attach','send') or request_id is null then raise exception 'Bad request'; end if;
 perform 1 from private.guest_threads where customer=target for update;
 if action in ('reserve','attach') then
  select * into f from private.guest_files x where x.customer=target and x.staff=team and x.ticket=request_id;
  if not found then
   if action<>'reserve' or (select count(*) from private.guest_files x where x.customer=target and x.staff=team and x.created_at>now()-interval '24 hours')>=5
    then raise exception 'Upload unavailable'; end if;
   insert into private.guest_files(customer,staff,ticket,mime) values(target,team,request_id,mime) returning * into f;
  end if;
  if f.mime is distinct from mime then raise exception 'Upload conflict'; end if;
  if f.message_id is not null then return jsonb_build_object('sent',f.message_id); end if;
  if action='reserve' then return jsonb_build_object('key',f.object_key); end if;
  if not exists(select 1 from storage.objects o where o.bucket_id='espoza-private-support' and o.name=f.object_key::text and o.metadata->>'mimetype'=mime)
   then raise exception 'Missing object'; end if;
  message:='📎';product:=null;
 elsif message='📎' then raise exception 'Reserved'; end if;
 if product is not null and (not team or not exists(select 1 from public.products p where p.id=product and p.active and p.archived_at is null))
  then raise insufficient_privilege; end if;
 select m.id into msg_id from private.guest_messages m where m.customer=target and m.staff=team and m.request_id=guest_desk.request_id
  and m.message=guest_desk.message and m.product_id is not distinct from product;
 if found then return jsonb_build_object('sent',msg_id); end if;
 if (select count(*) from private.guest_messages m where m.customer=target and m.staff=team and m.created_at>now()-interval '1 minute')>=10
  then raise exception 'Rate limit'; end if;
 insert into private.guest_messages(customer,staff,request_id,message,product_id) values(target,team,request_id,message,product) returning id into msg_id;
 if action='attach' then update private.guest_files set message_id=msg_id where object_key=f.object_key; end if;
 update private.guest_threads set updated_at=clock_timestamp(),last_id=msg_id where customer=target;
 return jsonb_build_object('sent',msg_id);
end;
$$;
create function public.espoza_guest_desk(target uuid,action text,secret text default null,request_id uuid default null,message text default null,product uuid default null,cursor_id bigint default null,mime text default null)
returns jsonb language sql security invoker set search_path=''
return private.guest_desk(target,action,secret,request_id,message,product,cursor_id,mime);
revoke all on function private.guest_desk(uuid,text,text,uuid,text,uuid,bigint,text),public.espoza_guest_desk(uuid,text,text,uuid,text,uuid,bigint,text) from public,anon,authenticated;
grant execute on function private.guest_desk(uuid,text,text,uuid,text,uuid,bigint,text),public.espoza_guest_desk(uuid,text,text,uuid,text,uuid,bigint,text) to anon,authenticated;
notify pgrst,'reload schema';
