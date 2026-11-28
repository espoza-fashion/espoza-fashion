alter table public.products
  add column editorial jsonb not null default '{}'::jsonb
  check (jsonb_typeof(editorial) = 'object');

create table public.product_videos (
  product_id uuid primary key references public.products(id) on delete cascade,
  object_path text not null check (object_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$'),
  titles jsonb not null default '{}'::jsonb check (jsonb_typeof(titles) = 'object'),
  visible boolean not null default false,
  archived_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.product_videos enable row level security;
revoke all on public.product_videos from public, anon, authenticated;
grant select on public.product_videos to anon, authenticated;
grant insert, update on public.product_videos to authenticated;

create policy "read visible product videos" on public.product_videos for select to anon, authenticated
using (visible and archived_at is null and exists (select 1 from public.products where id = product_id and active));
create policy "manage product videos" on public.product_videos for all to authenticated
using (private.is_admin()) with check (private.is_admin());

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('product-videos','product-videos',true,12582912,array['video/mp4','video/webm'])
on conflict (id) do nothing;

create policy "admins upload product videos" on storage.objects for insert to authenticated
with check (bucket_id = 'product-videos' and private.is_admin());
create policy "admins view product video files" on storage.objects for select to authenticated
using (bucket_id = 'product-videos' and private.is_admin());
notify pgrst, 'reload schema';
