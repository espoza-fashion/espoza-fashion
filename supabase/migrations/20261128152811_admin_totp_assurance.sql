create function private.admin_assurance_allowed()
returns boolean language sql stable security definer set search_path = ''
return coalesce(auth.jwt()->>'aal' = 'aal2', false) or not exists (
  select 1 from auth.mfa_factors
  where user_id = auth.uid() and status = 'verified' and factor_type = 'totp'
);

revoke execute on function private.admin_assurance_allowed() from public, anon, authenticated;
grant execute on function private.admin_assurance_allowed() to anon, authenticated;

alter policy "admin can read own admin row" on public.admin_users
  using (user_id = (select auth.uid()) and (select private.admin_assurance_allowed()));

create or replace function private.is_admin()
returns boolean language sql stable set search_path = ''
return private.admin_assurance_allowed() and exists (
  select 1 from public.admin_users where user_id = (select auth.uid())
);

notify pgrst, 'reload schema';
