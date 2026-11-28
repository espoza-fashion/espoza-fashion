create function private.storefront_hidden_sections()
returns text[] language sql stable security definer set search_path = ''
return (
  select coalesce(array_agg(distinct section_id), '{}'::text[])
  from (
    select coalesce(nullif(config->>'element_id',''),section_key) as section_id from public.site_sections where visible = false
  ) as sections
  where section_id in ('intro','feedback','catalog','trust','story','wishlistSection','publicWishesSection')
);

create function public.espoza_hidden_storefront_sections()
returns text[] language sql stable security invoker set search_path = ''
return private.storefront_hidden_sections();

revoke execute on function private.storefront_hidden_sections(), public.espoza_hidden_storefront_sections()
  from public, anon, authenticated;
grant execute on function private.storefront_hidden_sections(), public.espoza_hidden_storefront_sections() to anon, authenticated;
notify pgrst, 'reload schema';
