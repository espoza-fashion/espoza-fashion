-- Apply before publishing chat screenshots on the redesigned storefront.
-- Existing records and files are retained. Review and redact each image before approval.
begin;

alter table public.feedback
  add column if not exists privacy_reviewed boolean not null default false,
  add column if not exists platform text
    check (platform in ('instagram', 'messenger', 'whatsapp', 'tiktok', 'snapchat'));

alter policy "public read active feedback" on public.feedback
  using (active and privacy_reviewed);

notify pgrst, 'reload schema';
commit;
