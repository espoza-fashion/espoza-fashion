create table private.reel_likes (
  reel_id uuid not null references public.store_reels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (reel_id, user_id)
);
create table private.reel_comments (
  id uuid primary key,
  reel_id uuid not null references public.store_reels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text check (length(display_name) <= 32),
  message text not null check (length(btrim(message)) between 1 and 500),
  created_at timestamptz not null default clock_timestamp(),
  hidden_at timestamptz
);
create index reel_comments_display on private.reel_comments(reel_id,created_at desc,id) where hidden_at is null;
create index reel_comments_throttle on private.reel_comments(user_id,created_at desc);
create index reel_comments_moderation on private.reel_comments(created_at desc,id);
create index reel_likes_user on private.reel_likes(user_id);
alter table private.reel_likes enable row level security;
alter table private.reel_comments enable row level security;
revoke all on private.reel_likes, private.reel_comments from public,anon,authenticated;

create function private.reel_is_public(p_reel_id uuid)
returns boolean language sql stable set search_path='' return exists(
  select 1 from public.store_reels where id=p_reel_id and visible and archived_at is null
);

create function private.reel_engagement(p_reel_id uuid)
returns jsonb language sql stable security definer set search_path='' return (
  select jsonb_build_object(
    'likes',(select count(*) from private.reel_likes where reel_id=p_reel_id),
    'liked',exists(select 1 from private.reel_likes where reel_id=p_reel_id and user_id=(select auth.uid())),
    'comment_count',(select count(*) from private.reel_comments where reel_id=p_reel_id and hidden_at is null),
    'comments',coalesce((select jsonb_agg(to_jsonb(row) order by created_at desc,id) from (
      select id,display_name,message,created_at,user_id is not distinct from (select auth.uid()) as mine
      from private.reel_comments where reel_id=p_reel_id and hidden_at is null
      order by created_at desc,id limit 40
    ) row),'[]'::jsonb)
  )
  where private.reel_is_public(p_reel_id)
);

create function public.espoza_reel_engagement(p_reel_id uuid)
returns jsonb language sql stable security invoker set search_path=''
return private.reel_engagement(p_reel_id);

create function private.set_reel_like(p_reel_id uuid,p_liked boolean)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception using errcode='42501'; end if;
  if not private.reel_is_public(p_reel_id) then raise exception 'Reel unavailable'; end if;
  if p_liked then
    insert into private.reel_likes(reel_id,user_id) values(p_reel_id,actor) on conflict do nothing;
  else
    delete from private.reel_likes where reel_id=p_reel_id and user_id=actor;
  end if;
end;
$$;

create function public.espoza_set_reel_like(p_reel_id uuid,p_liked boolean)
returns void language sql security invoker set search_path=''
return private.set_reel_like(p_reel_id,p_liked);

create function private.add_reel_comment(p_reel_id uuid,p_id uuid,p_message text)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
  first_name text;
begin
  if actor is null then raise exception using errcode='42501'; end if;
  if not private.reel_is_public(p_reel_id) then raise exception 'Reel unavailable'; end if;
  p_message:=btrim(p_message);
  if p_message is null or length(p_message) not between 1 and 500 then raise exception 'Invalid comment'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,12215));
  if exists(select 1 from private.reel_comments where id=p_id and user_id=actor and reel_id=p_reel_id) then return; end if;
  if (select count(*) from private.reel_comments where user_id=actor and created_at>clock_timestamp()-interval '1 minute')>=4
    then raise exception using errcode='P0001',message='Please wait before posting another comment'; end if;
  select left((regexp_match(btrim(name),'^([[:alpha:]][[:alpha:]''’-]{0,31})([[:space:]]|$)'))[1],32)
    into first_name from public.customers where user_id=actor limit 1;
  insert into private.reel_comments(id,reel_id,user_id,display_name,message)
  values(p_id,p_reel_id,actor,nullif(btrim(first_name),''),p_message);
end;
$$;

create function public.espoza_add_reel_comment(p_reel_id uuid,p_id uuid,p_message text)
returns void language sql security invoker set search_path=''
return private.add_reel_comment(p_reel_id,p_id,p_message);

create function private.delete_my_reel_comment(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception using errcode='42501'; end if;
  delete from private.reel_comments where id=p_id and user_id=auth.uid();
end;
$$;

create function public.espoza_delete_my_reel_comment(p_id uuid)
returns void language sql security invoker set search_path=''
return private.delete_my_reel_comment(p_id);

create function private.admin_reel_comments(p_reel_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or private.is_admin() is not true then raise exception using errcode='42501'; end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(row) order by created_at desc,id),'[]'::jsonb)
    from (select id,display_name,message,created_at,hidden_at from private.reel_comments
      where reel_id=p_reel_id order by created_at desc,id limit 100) row
  );
end;
$$;

create function public.espoza_admin_reel_comments(p_reel_id uuid)
returns jsonb language sql stable security invoker set search_path=''
return private.admin_reel_comments(p_reel_id);

create function private.moderate_reel_comment(p_id uuid,p_hide boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or private.is_admin() is not true then raise exception using errcode='42501'; end if;
  update private.reel_comments set hidden_at=case when p_hide then clock_timestamp() else null end
  where id=p_id and (hidden_at is not null) is distinct from p_hide;
end;
$$;

create function public.espoza_moderate_reel_comment(p_id uuid,p_hide boolean)
returns void language sql security invoker set search_path=''
return private.moderate_reel_comment(p_id,p_hide);

revoke all on function private.reel_is_public(uuid),private.reel_engagement(uuid),public.espoza_reel_engagement(uuid),
  private.set_reel_like(uuid,boolean),public.espoza_set_reel_like(uuid,boolean),
  private.add_reel_comment(uuid,uuid,text),public.espoza_add_reel_comment(uuid,uuid,text),
  private.delete_my_reel_comment(uuid),public.espoza_delete_my_reel_comment(uuid),
  private.admin_reel_comments(uuid),public.espoza_admin_reel_comments(uuid),
  private.moderate_reel_comment(uuid,boolean),public.espoza_moderate_reel_comment(uuid,boolean)
from public,anon,authenticated;
grant execute on function private.reel_engagement(uuid),public.espoza_reel_engagement(uuid) to anon,authenticated;
grant execute on function private.set_reel_like(uuid,boolean),public.espoza_set_reel_like(uuid,boolean),
  private.add_reel_comment(uuid,uuid,text),public.espoza_add_reel_comment(uuid,uuid,text),
  private.delete_my_reel_comment(uuid),public.espoza_delete_my_reel_comment(uuid),
  private.admin_reel_comments(uuid),public.espoza_admin_reel_comments(uuid),
  private.moderate_reel_comment(uuid,boolean),public.espoza_moderate_reel_comment(uuid,boolean) to authenticated;

-- Push is triggered by committed records already tracked in the admin activity log.
create function private.enqueue_admin_activity_push()
returns trigger language plpgsql security definer set search_path='' as $$
declare dispatch_token text;
  target_order text;
begin
  if new.table_name='orders' and new.operation='insert' then return null; end if;
  if current_setting('espoza.activity_push_sent',true)='on' then return null; end if;
  select decrypted_secret into dispatch_token from vault.decrypted_secrets
  where name='espoza_admin_push_dispatch' limit 1;
  if dispatch_token is null then return null; end if;
  if new.table_name in ('orders','order_checkout_details','order_adjustments') and new.operation<>'delete' then
    target_order:=new.record_key;
  end if;
  perform net.http_post(
    url:='https://opqbcfxqtmyebxsafeea.supabase.co/functions/v1/espoza-admin-push',
    headers:=jsonb_build_object('Content-Type','application/json','X-Espoza-Push-Token',dispatch_token),
    body:=jsonb_build_object('type','admin_activity','table',new.table_name,'operation',new.operation,
      'order_id',target_order,'status_changed',new.previous_status is distinct from new.current_status),
    timeout_milliseconds:=8000
  );
  perform set_config('espoza.activity_push_sent','on',true);
  return null;
exception when others then
  raise warning 'Admin activity notification could not be queued';
  return null;
end;
$$;
revoke all on function private.enqueue_admin_activity_push() from public,anon,authenticated;

create or replace function private.record_admin_activity()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  old_row jsonb;
  new_row jsonb;
  changed_row jsonb;
  record_identifier text;
  activity text := lower(tg_op);
begin
  if actor is null or private.is_admin() is not true then return null; end if;
  if tg_op<>'INSERT' then old_row:=to_jsonb(old); end if;
  if tg_op<>'DELETE' then new_row:=to_jsonb(new); end if;
  if tg_op='UPDATE' and old_row-'updated_at'=new_row-'updated_at' then return null; end if;
  if tg_op='UPDATE' and new_row ? 'archived_at' then
    if old_row->>'archived_at' is null and new_row->>'archived_at' is not null then activity:='archive';
    elsif old_row->>'archived_at' is not null and new_row->>'archived_at' is null then activity:='restore';
    end if;
  end if;
  changed_row:=coalesce(new_row,old_row);
  record_identifier:=case when tg_table_name='order_adjustments' then changed_row->>'order_id'
    else coalesce(changed_row->>'key',changed_row->>'section_key',changed_row->>'id',
      changed_row->>'order_id',changed_row->>'product_id',changed_row->>'customer_id') end;
  if tg_table_name='product_variant_inventory' then
    record_identifier:=concat_ws(' / ',record_identifier,changed_row->>'size',changed_row->>'color');
  elsif tg_table_name='product_categories' then
    record_identifier:=concat_ws(' / ',record_identifier,changed_row->>'category_id');
  end if;
  if record_identifier is null then return null; end if;
  insert into private.admin_activity_log(actor_user_id,operation,table_name,record_key,previous_status,current_status)
  values(actor,activity,tg_table_name,left(record_identifier,160),
    case when tg_table_name='orders' then old_row->>'status' end,
    case when tg_table_name='orders' then new_row->>'status' end);
  return null;
end;
$$;

create trigger espoza_admin_activity_push after insert on private.admin_activity_log
for each row execute function private.enqueue_admin_activity_push();

drop trigger espoza_admin_activity on public.orders;
create trigger espoza_admin_activity after insert or update or delete on public.orders
for each row execute function private.record_admin_activity();

drop trigger espoza_admin_activity on private.order_checkout_details;
create trigger espoza_admin_activity after insert or update on private.order_checkout_details
for each row execute function private.record_admin_activity();

create trigger espoza_admin_activity after insert on private.order_adjustments
for each row execute function private.record_admin_activity();
create trigger espoza_admin_activity after insert or update or delete on public.store_reels
for each row execute function private.record_admin_activity();
create trigger espoza_admin_activity after insert or update on public.admin_crm_profiles
for each row execute function private.record_admin_activity();
create trigger espoza_admin_activity after update of hidden_at on private.reel_comments
for each row execute function private.record_admin_activity();

-- Former administrators no longer receive notifications registered while they had access.
create or replace function public.espoza_admin_push_list_subscriptions()
returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
  if auth.role() is distinct from 'service_role' then raise exception 'forbidden'; end if;
  return query select s.subscription from private.admin_push_subscriptions s
  join public.admin_users a on a.user_id=s.user_id;
end;
$$;

notify pgrst,'reload schema';
