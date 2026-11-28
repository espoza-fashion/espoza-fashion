create policy "public read storefront presentation" on public.store_settings
for select to anon, authenticated using (key = 'store_presentation');
