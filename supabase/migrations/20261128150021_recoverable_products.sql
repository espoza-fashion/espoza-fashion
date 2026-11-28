alter table public.products
  add column archived_at timestamptz,
  add column archived_was_active boolean;

create function private.archive_product(p_id uuid, p_archive boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(private.is_admin(), false) then
    raise exception using errcode = '42501', message = 'Product administration is restricted.';
  end if;
  if p_archive then
    update public.products set archived_at = now(), archived_was_active = active, active = false
    where id = p_id and archived_at is null;
  else
    update public.products set active = coalesce(archived_was_active, false), archived_at = null, archived_was_active = null
    where id = p_id and archived_at is not null;
  end if;
end;
$$;

create function public.espoza_archive_product(p_id uuid, p_archive boolean)
returns void language sql security invoker set search_path = ''
return private.archive_product(p_id, p_archive);

revoke execute on function private.archive_product(uuid,boolean), public.espoza_archive_product(uuid,boolean) from public, anon, authenticated;
grant execute on function private.archive_product(uuid,boolean), public.espoza_archive_product(uuid,boolean) to authenticated;
notify pgrst, 'reload schema';
