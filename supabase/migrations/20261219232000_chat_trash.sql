-- Reversible removal from the staff inbox. No customer content is modified.
create table private.chat_trash(
 thread_id uuid not null,is_guest boolean not null,through_id bigint not null,
 moved_by uuid not null,changed_at timestamptz not null default now(),
 primary key(thread_id,is_guest)
);
alter table private.chat_trash enable row level security;
revoke all on private.chat_trash from public,anon,authenticated;
create function private.chat_trash_action(thread_id uuid, is_guest boolean, expected_last bigint, restore boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare current_last bigint;
begin
 if auth.uid() is null or private.is_admin() is not true then raise insufficient_privilege;end if;
 if thread_id is null then
  return (select coalesce(jsonb_agg(jsonb_build_array(t.thread_id,t.is_guest,t.through_id)),'[]'::jsonb)
    from private.chat_trash t where t.through_id>0);
 end if;
 if is_guest is null or restore is null or expected_last is null or expected_last<=0 then return 'false';end if;
 if is_guest then
  select last_id into current_last from private.guest_threads where customer=thread_id for update;
 else
  select last_id into current_last from public.support_threads where customer=thread_id for update;
 end if;
 if current_last is distinct from expected_last then return 'false';end if;
 insert into private.chat_trash as t(thread_id,is_guest,through_id,moved_by)
 values(thread_id,is_guest,case when restore then 0 else expected_last end,auth.uid())
 on conflict on constraint chat_trash_pkey do update set through_id=excluded.through_id,moved_by=excluded.moved_by,changed_at=now()
 where t.through_id<>excluded.through_id;
 if found then
  insert into private.admin_activity_log(actor_user_id,operation,table_name,record_key)
  values(auth.uid(),case when restore then 'restore' else 'archive' end,
    case when is_guest then 'guest_messages' else 'support_messages' end,thread_id::text);
 end if;
 return 'true';
end;
$$;
create function public.espoza_chat_trash(thread_id uuid default null,is_guest boolean default null,expected_last bigint default null,restore boolean default false)
returns jsonb language sql security invoker set search_path=''
return private.chat_trash_action(thread_id,is_guest,expected_last,restore);
revoke all on function public.espoza_chat_trash(uuid,boolean,bigint,boolean),private.chat_trash_action(uuid,boolean,bigint,boolean) from public,anon,authenticated;
grant execute on function public.espoza_chat_trash(uuid,boolean,bigint,boolean),private.chat_trash_action(uuid,boolean,bigint,boolean) to authenticated;
notify pgrst,'reload schema';
