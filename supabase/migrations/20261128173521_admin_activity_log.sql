create table private.admin_activity_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default clock_timestamp(),
  actor_user_id uuid not null,
  operation text not null check (operation in ('insert', 'update', 'delete', 'archive', 'restore')),
  table_name text not null,
  record_key text not null,
  previous_status text,
  current_status text
);

alter table private.admin_activity_log enable row level security;
revoke all on private.admin_activity_log from public, anon, authenticated;

create function private.record_admin_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  old_row jsonb;
  new_row jsonb;
  changed_row jsonb;
  record_identifier text;
  activity text := lower(tg_op);
begin
  if actor is null or private.is_admin() is not true then
    return null;
  end if;

  if tg_op <> 'INSERT' then old_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_row := to_jsonb(new); end if;
  if tg_op = 'UPDATE' and old_row - 'updated_at' = new_row - 'updated_at' then
    return null;
  end if;

  if tg_op = 'UPDATE' and new_row ? 'archived_at' then
    if old_row->>'archived_at' is null and new_row->>'archived_at' is not null then
      activity := 'archive';
    elsif old_row->>'archived_at' is not null and new_row->>'archived_at' is null then
      activity := 'restore';
    end if;
  end if;

  changed_row := coalesce(new_row, old_row);
  record_identifier := coalesce(changed_row->>'key', changed_row->>'section_key', changed_row->>'id',
    changed_row->>'order_id', changed_row->>'product_id');
  if tg_table_name = 'product_variant_inventory' then
    record_identifier := concat_ws(' / ', record_identifier, changed_row->>'size', changed_row->>'color');
  elsif tg_table_name = 'product_categories' then
    record_identifier := concat_ws(' / ', record_identifier, changed_row->>'category_id');
  end if;

  insert into private.admin_activity_log (actor_user_id, operation, table_name, record_key, previous_status, current_status)
  values (actor, activity, tg_table_name, left(record_identifier, 160),
    case when tg_table_name = 'orders' then old_row->>'status' end,
    case when tg_table_name = 'orders' then new_row->>'status' end);
  return null;
end;
$$;

revoke execute on function private.record_admin_activity() from public, anon, authenticated;

do $$
declare
  source_table text;
begin
  foreach source_table in array array[
    'products','product_images','product_sizes','product_colors','product_variant_inventory','product_videos',
    'product_categories','categories','media_library','sliders','feedback','customer_reviews',
    'delivery_areas','coupons','store_settings','site_sections'
  ] loop
    execute format('create trigger espoza_admin_activity after insert or update or delete on public.%I
      for each row execute function private.record_admin_activity()', source_table);
  end loop;
end;
$$;

create trigger espoza_admin_activity after update of status on public.orders
for each row when (old.status is distinct from new.status)
execute function private.record_admin_activity();

create trigger espoza_admin_activity after update on private.order_checkout_details
for each row execute function private.record_admin_activity();

create function private.admin_activity(p_before bigint, p_limit integer)
returns table (id bigint, occurred_at timestamptz, actor_user_id uuid, operation text, table_name text,
  record_key text, previous_status text, current_status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.is_admin() is not true then
    raise exception using errcode = '42501', message = 'Administrator permission required';
  end if;
  return query select log.id, log.occurred_at, log.actor_user_id, log.operation, log.table_name,
    log.record_key, log.previous_status, log.current_status
  from private.admin_activity_log as log
  where p_before is null or log.id < p_before
  order by log.id desc limit least(100, greatest(1, coalesce(p_limit, 25)));
end;
$$;

create function public.espoza_admin_activity(p_before bigint default null, p_limit integer default 25)
returns table (id bigint, occurred_at timestamptz, actor_user_id uuid, operation text, table_name text,
  record_key text, previous_status text, current_status text)
language sql stable security invoker set search_path = ''
begin atomic
  select * from private.admin_activity(p_before, p_limit);
end;

revoke execute on function private.admin_activity(bigint, integer), public.espoza_admin_activity(bigint, integer) from public, anon, authenticated;
grant execute on function private.admin_activity(bigint, integer), public.espoza_admin_activity(bigint, integer) to authenticated;
notify pgrst, 'reload schema';
