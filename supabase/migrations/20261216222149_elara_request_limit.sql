-- Shared admission control for verified assistant requests across all function instances.
create schema espoza_elara_private;
revoke all on schema espoza_elara_private from public, anon, authenticated;
grant usage on schema espoza_elara_private to service_role;

create table espoza_elara_private.request_limits (
  minute_start timestamptz not null,
  client_key text not null,
  hits integer not null default 1,
  primary key (minute_start, client_key)
);

alter table espoza_elara_private.request_limits enable row level security;
revoke all on espoza_elara_private.request_limits from public, anon, authenticated;
grant select, insert, update, delete on espoza_elara_private.request_limits to service_role;

create function public.elara_request_allowed(p_client text)
returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  bucket timestamptz := date_trunc('minute', clock_timestamp());
  request_key text := md5(extract(epoch from bucket)::text || ':' || left(coalesce(p_client, 'unknown'), 64));
  store_hits integer;
begin
  -- Reserve from the storefront-wide budget first. The row lock also serializes
  -- the cleanup and caps the number of short-lived client counters.
  insert into espoza_elara_private.request_limits as limits (minute_start, client_key)
    values (bucket, 'store')
  on conflict (minute_start, client_key) do update set hits = limits.hits + 1
    where limits.hits < 120
  returning hits into store_hits;
  if not found then return false; end if;

  if store_hits = 1 then
    delete from espoza_elara_private.request_limits where minute_start < bucket - interval '1 minute';
  end if;

  insert into espoza_elara_private.request_limits as limits (minute_start, client_key)
    values (bucket, request_key)
  on conflict (minute_start, client_key) do update set hits = limits.hits + 1
    where limits.hits < 12;
  if found then return true; end if;

  update espoza_elara_private.request_limits as limits set hits = limits.hits - 1
    where limits.minute_start = bucket and limits.client_key = 'store';
  return false;
end;
$$;

revoke all on function public.elara_request_allowed(text) from public, anon, authenticated;
grant execute on function public.elara_request_allowed(text) to service_role;
