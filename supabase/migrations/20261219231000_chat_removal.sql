-- Keep empty thread metadata for realtime updates and for returning guest sessions.
create table private.chat_disposals(
 object_key uuid primary key, queued_at timestamptz not null default now()
);
alter table private.chat_disposals enable row level security;
revoke all on private.chat_disposals from public,anon,authenticated;
-- Only server-selected object names may be removed via the Storage API.
create function public.espoza_chat_disposals(done uuid[] default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
 if done is not null then
  delete from private.chat_disposals where object_key=any(done);
  return 'true'::jsonb;
 end if;
 return (select coalesce(jsonb_agg(object_key),'[]'::jsonb)
 from (select object_key from private.chat_disposals order by queued_at limit 100) batch);
end;
$$;
revoke all on function public.espoza_chat_disposals(uuid[]) from public,anon,authenticated;
grant execute on function public.espoza_chat_disposals(uuid[]) to service_role;
create function private.dispatch_chat_cleanup() returns void
language plpgsql security definer set search_path='' as $$
declare token text;
begin
 if not exists(select from private.chat_disposals) then return;end if;
 select decrypted_secret into strict token from vault.decrypted_secrets where name='espoza_admin_push_dispatch';
 perform net.http_post(url:='https://opqbcfxqtmyebxsafeea.supabase.co/functions/v1/espoza-admin-push',
  headers:=jsonb_build_object('Content-Type','application/json','X-Espoza-Push-Token',token),
  body:='{"type":"chat_cleanup"}'::jsonb,timeout_milliseconds:=20000);
end;
$$;
revoke all on function private.dispatch_chat_cleanup() from public,anon,authenticated;
select cron.schedule('espoza-chat-cleanup','*/5 * * * *',$job$select private.dispatch_chat_cleanup()$job$);
notify pgrst,'reload schema';
