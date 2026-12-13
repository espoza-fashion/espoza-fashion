-- Counts only. No message, measurement, IP, session or customer identifiers.
create table public.elara_daily_usage (
  day date not null default (now() at time zone 'Asia/Jerusalem')::date,
  kind text not null check (kind in ('model','sizing','delivery','catalog','other')),
  locale text not null check (locale in ('ar','he','en','all')),
  hits bigint not null default 1 check (hits > 0),
  primary key(day,kind,locale),
  check ((kind = 'model') = (locale = 'all'))
);
alter table public.elara_daily_usage enable row level security;
revoke all on public.elara_daily_usage from public, anon, authenticated;
grant select on public.elara_daily_usage to authenticated;
create policy elara_admin_usage on public.elara_daily_usage
  for select to authenticated using ((select private.is_admin()));
grant select, insert, update on public.elara_daily_usage to service_role;

-- A single counter shared by both providers and all workers. Each retry costs one attempt.
create function public.elara_count(p_kind text, p_locale text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  cap integer;
begin
  if p_kind = 'model' then
    select nullif(value #>> '{}','')::integer into cap from public.store_settings where key = 'elara_daily_limit';
    if cap <= 0 then return false; end if;
  end if;
  insert into public.elara_daily_usage as usage (kind,locale) values (p_kind,p_locale)
  on conflict (day,kind,locale) do update set hits = usage.hits + 1
    where cap is null or usage.hits < cap;
  return found;
end;
$$;
revoke all on function public.elara_count(text,text) from public, anon, authenticated;
grant execute on function public.elara_count(text,text) to service_role;
