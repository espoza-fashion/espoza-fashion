-- Run manually in the Supabase SQL Editor for the Espoza project.
-- Adds optional fields without changing existing customer or product records.
-- Publishes the confirmed 24-hour opening schedule.
begin;

alter table public.products add column if not exists occasion jsonb;
alter table public.customers add column if not exists default_delivery_area_id uuid
  references public.delivery_areas (id) on delete set null;

grant select (occasion) on table public.products to anon, authenticated;
grant select (default_delivery_area_id), update (default_delivery_area_id)
  on table public.customers to authenticated;

-- Expose only the storefront settings used by this change.
drop policy if exists "public read Espoza delivery and contact" on public.store_settings;
create policy "public read Espoza delivery and contact"
  on public.store_settings for select to anon, authenticated
  using (key in (
    'store_address', 'store_hours', 'delivery_time_en',
    'exchange_policy_en', 'return_policy', 'return_policy_en'
  ));

insert into public.store_settings (key, value) values (
  'store_hours', jsonb_build_object('ar', '24 ساعة', 'en', 'Open 24 hours', 'he', 'פתוח 24 שעות')
)
on conflict (key) do update set value = excluded.value;

notify pgrst, 'reload schema';
commit;

-- To assign a product occasion, uncomment the statement and supply real values.
-- Use the same Arabic label for products that should share a filter option.
-- update public.products
-- set occasion = jsonb_build_object('ar', '<AR>', 'en', '<EN>', 'he', '<HE>')
-- where id = '<PRODUCT_UUID>'::uuid
-- returning id, occasion;

-- No storefront address or free-delivery threshold was provided.
-- The checkout keeps validating the fee against the selected delivery_areas row.
