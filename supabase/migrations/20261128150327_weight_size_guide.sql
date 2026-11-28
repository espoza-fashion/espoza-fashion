insert into public.store_settings(key,value)
values ('weight_size_guide', '{"minimum":50,"rows":[{"upper":56,"size":"38"},{"upper":62,"size":"40"},{"upper":70,"size":"42"},{"upper":75,"size":"44"},{"upper":83,"size":"46"},{"upper":90,"size":"48"},{"upper":95,"size":"50"},{"upper":105,"size":"52"},{"upper":110,"size":"54"},{"upper":120,"size":"56"}]}'::jsonb)
on conflict (key) do nothing;
