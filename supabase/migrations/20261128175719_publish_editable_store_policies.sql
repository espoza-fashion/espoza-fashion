create policy "public read edited store policies" on public.store_settings
for select to anon, authenticated using (key = 'store_policies');

update public.store_settings s
set value = jsonb_set(s.value, '{policyItems,7,2}',
  to_jsonb(replace(s.value #>> '{policyItems,7,2}', copy.old_text, copy.new_text)))
from (values
  ('site_content_ar', 'قبل إرساله عبر واتساب', 'قبل تأكيد الطلب على الموقع'),
  ('site_content_en', 'before you send your order through WhatsApp', 'before confirming your order on the website'),
  ('site_content_he', 'לפני שליחת ההזמנה בוואטסאפ', 'לפני אישור ההזמנה באתר')
) as copy(key, old_text, new_text)
where s.key = copy.key and s.value #>> '{policyItems,7,0}' = '08'
  and strpos(s.value #>> '{policyItems,7,2}', copy.old_text) > 0;
