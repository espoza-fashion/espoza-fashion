alter table public.product_videos
  add column poster_url text
    check (poster_url is null or (length(poster_url) <= 1800 and poster_url ~ '^https://')),
  add column sort_order integer not null default 0
    check (sort_order between 0 and 99999);

notify pgrst, 'reload schema';
