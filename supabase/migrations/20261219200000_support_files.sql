-- This bucket has no public policies. Only the media function can write objects.
create table private.support_files(
 actor uuid not null,
 ticket uuid not null,
 target uuid not null,
 object_key uuid not null default gen_random_uuid() unique,
 mime text not null check(mime in ('image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/webm','audio/mp4','audio/ogg')),
 created_at timestamptz not null default clock_timestamp(),
 message_id bigint unique references private.support_messages(id) on delete cascade,
 primary key(actor,ticket)
);
create index support_upload_quota on private.support_files(actor,created_at);
alter table private.support_files enable row level security;
revoke all on private.support_files from public,anon,authenticated;

create function private.support_media(target uuid,action text,ticket uuid,mime text,mid bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor_id uuid:=auth.uid();
 team boolean:=coalesce(private.is_admin(),false);
 f private.support_files%rowtype;
 sent bigint;
begin
 if actor_id is null or target is null or (actor_id<>target and not team) then raise insufficient_privilege; end if;
 if action='download' then
  select * into strict f from private.support_files x where x.message_id=mid and x.target=support_media.target;
  return jsonb_build_object('key',f.object_key,'type',f.mime);
 end if;
 if ticket is null or mime is null or action not in ('reserve','attach') then raise exception 'Invalid upload'; end if;
 if team and not exists(select 1 from public.support_threads where customer=target)
  then raise exception 'Missing conversation'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor_id::text,19));
 select * into f from private.support_files x where x.actor=actor_id and x.ticket=support_media.ticket;
 if not found then
  if action<>'reserve' or (select count(*) from private.support_files x where x.actor=actor_id and x.created_at>now()-interval '24 hours')>=10
   then raise exception 'Upload unavailable'; end if;
  insert into private.support_files(actor,ticket,target,mime) values(actor_id,ticket,target,mime) returning * into f;
 end if;
 if f.target<>target or f.mime<>mime then raise exception 'Upload conflict'; end if;
 if f.message_id is not null then return jsonb_build_object('sent',f.message_id); end if;
 if action='reserve' then return jsonb_build_object('key',f.object_key); end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='espoza-private-support' and o.name=f.object_key::text and o.metadata->>'mimetype'=mime)
  then raise exception 'Missing object'; end if;
 sent:=private.support_action(target,'send',ticket,'📎',null,null)::bigint;
 update private.support_files x set message_id=sent where x.actor=actor_id and x.ticket=support_media.ticket;
 return jsonb_build_object('sent',sent);
end;
$$;
create function public.espoza_support_media(target uuid,action text,ticket uuid default null,mime text default null,mid bigint default null)
returns jsonb language sql security invoker set search_path=''
return private.support_media(target,action,ticket,mime,mid);
revoke all on function private.support_media(uuid,text,uuid,text,bigint),public.espoza_support_media(uuid,text,uuid,text,bigint) from public,anon,authenticated;
grant execute on function private.support_media(uuid,text,uuid,text,bigint),public.espoza_support_media(uuid,text,uuid,text,bigint) to authenticated;
notify pgrst,'reload schema';
