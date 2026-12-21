alter table public.sliders add column image_url_en text, add column image_url_he text;
grant select(image_url_en,image_url_he) on public.sliders to anon,authenticated;
grant update(image_url_en,image_url_he),insert(image_url_en,image_url_he) on public.sliders to authenticated;

alter table public.customers
 add column username text check(username ~ '^[a-zA-Z0-9_.]{3,30}$'),
 add column portrait text check(length(portrait)<=65000 and portrait ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$');
create unique index customer_handle on public.customers(lower(username));
grant select(username,portrait),update(username,portrait,preferred_size) on public.customers to authenticated;

create table public.member_reports(
 id uuid primary key default gen_random_uuid(),
 member uuid not null default auth.uid() references auth.users on delete cascade,
 body text not null check(length(trim(body)) between 1 and 2000),
 resolved boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.member_reports enable row level security;
revoke all on public.member_reports from public,anon,authenticated;
grant select,insert(body),update(resolved) on public.member_reports to authenticated;
create policy submit on public.member_reports for insert to authenticated with check(member=auth.uid());
create policy read on public.member_reports for select to authenticated using(member=auth.uid() or private.is_admin());
create policy resolve on public.member_reports for update to authenticated using(private.is_admin()) with check(private.is_admin());

create function private.close_membership(expected uuid) returns text
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or actor is distinct from expected or exists(select from public.admin_users where user_id=actor)
 then raise insufficient_privilege; end if;
 if not exists(select from auth.sessions s where s.user_id=actor and s.id=(auth.jwt()->>'session_id')::uuid and s.created_at>now()-interval '10 minutes')
 or (exists(select from auth.mfa_factors f where f.user_id=actor and f.status='verified') and coalesce(auth.jwt()->>'aal','')<>'aal2')
 then return 'login'; end if;
 perform 1 from public.customers where user_id=actor for update;
 if not found then raise insufficient_privilege; end if;
 if exists(select from public.orders o join public.customers c on c.id=o.customer_id where c.user_id=actor and coalesce(o.status::text,'') not in ('completed','cancelled','returned','exchanged'))
 then return 'pending'; end if;
 update public.orders set customer_id=null where customer_id in (select id from public.customers where user_id=actor);
 delete from public.customers where user_id=actor;
 delete from auth.users where id=actor;
 if not found then raise insufficient_privilege; end if;
 return 'deleted';
end $$;
create function public.close_membership(expected uuid) returns text language sql security invoker set search_path=''
as $$ select private.close_membership(expected) $$;
revoke all on function private.close_membership(uuid),public.close_membership(uuid) from public,anon;
grant execute on function private.close_membership(uuid),public.close_membership(uuid) to authenticated;
notify pgrst,'reload schema';
