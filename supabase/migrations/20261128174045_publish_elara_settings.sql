create policy "public read Elara content" on public.store_settings
for select to anon, authenticated using (key in (
  'elara_faq', 'weight_size_guide', 'site_content_he', 'welcome_he',
  'delivery_time_he', 'exchange_policy_he', 'return_policy_he', 'payment_policy_he'
));
