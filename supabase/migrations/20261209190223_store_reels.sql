create table public.store_reels (
  id uuid primary key,
  object_path text not null unique check (
    object_path ~ '^reels/[0-9a-f-]{36}/[0-9a-f-]{36}\.mp4$'
    and split_part(object_path, '/', 2) = id::text
  ),
  titles jsonb not null default '{}'::jsonb check (jsonb_typeof(titles) = 'object'),
  poster_url text check (poster_url is null or (length(poster_url) <= 1800 and poster_url ~ '^https://')),
  sort_order integer not null default 0 check (sort_order between 0 and 99999),
  visible boolean not null default false,
  archived_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.store_reels enable row level security;
revoke all on public.store_reels from public, anon, authenticated;
grant select on public.store_reels to anon, authenticated;
grant insert, update on public.store_reels to authenticated;

create policy "read published reels" on public.store_reels for select to anon, authenticated
using (visible and archived_at is null);

create policy "manage reels as admin" on public.store_reels for all to authenticated
using (private.is_admin()) with check (private.is_admin());

create index store_reels_public_order on public.store_reels (sort_order, updated_at desc, id)
where visible and archived_at is null;

create policy "admins remove unused video objects" on storage.objects for delete to authenticated
using (
  bucket_id = 'product-videos'
  and private.is_admin()
  and not exists (select 1 from public.product_videos where object_path = objects.name)
  and not exists (select 1 from public.store_reels where object_path = objects.name)
);

notify pgrst, 'reload schema';
