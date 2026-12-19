create or replace function private.enqueue_admin_activity_push()
returns trigger language plpgsql security definer set search_path='' as $$
declare dispatch_token text;
  target_order text;
  event_table text;
  event_operation text;
  status_changed boolean:=false;
begin
  if tg_table_name='admin_activity_log' then
    if new.table_name='orders' and new.operation='insert' then return null; end if;
  end if;
  select decrypted_secret into dispatch_token from vault.decrypted_secrets
  where name='espoza_admin_push_dispatch' limit 1;
  if dispatch_token is null then return null; end if;
  if tg_table_name='admin_activity_log' then
    event_table:=new.table_name;
    event_operation:=new.operation;
    status_changed:=new.previous_status is distinct from new.current_status;
  else
    event_table:=tg_table_name;
    event_operation:=lower(tg_op);
  end if;
  if event_table in ('orders','order_checkout_details','order_adjustments') and event_operation<>'delete' then
    target_order:=new.record_key;
  end if;
  perform net.http_post(
    url:='https://opqbcfxqtmyebxsafeea.supabase.co/functions/v1/espoza-admin-push',
    headers:=jsonb_build_object('Content-Type','application/json','X-Espoza-Push-Token',dispatch_token),
    body:=jsonb_build_object('type','admin_activity','table',event_table,'operation',event_operation,
      'event_id',gen_random_uuid(),
      'order_id',target_order,'status_changed',status_changed),
    timeout_milliseconds:=8000
  );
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
    else coalesce(case when tg_table_name='admin_daily_costs' then changed_row->>'day' end,changed_row->>'key',changed_row->>'section_key',changed_row->>'id',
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

-- Security changes can originate outside an authenticated admin session.
-- Only send the event category, never account or contact information.
create trigger espoza_membership_push after insert or update or delete on public.admin_users
for each row execute function private.enqueue_admin_activity_push();
create trigger espoza_waitlist_push after insert on private.stock_waitlist
for each row execute function private.enqueue_admin_activity_push();
create trigger espoza_admin_activity after update of contacted_at on private.stock_waitlist
for each row execute function private.record_admin_activity();
create trigger espoza_admin_activity after insert or update or delete on public.admin_daily_costs
for each row execute function private.record_admin_activity();
