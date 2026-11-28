alter table public.customers add column preferred_size text check (length(preferred_size) <= 32);

create table public.customer_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,product_id)
);
create index customer_favorites_product_id_idx on public.customer_favorites(product_id);
alter table public.customer_favorites enable row level security;

revoke all on public.customer_favorites from public, anon, authenticated;
grant select, insert, delete on public.customer_favorites to authenticated;
create policy "read own favorites" on public.customer_favorites for select to authenticated
using (user_id = (select auth.uid()));
create policy "add own favorites" on public.customer_favorites for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.products where id = product_id and active));
create policy "remove own favorites" on public.customer_favorites for delete to authenticated
using (user_id = (select auth.uid()));

create function private.moderate_customer_review()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and not coalesce(private.is_admin(),false) then new.active := false; end if;
  return new;
end;
$$;

revoke execute on function private.moderate_customer_review() from public, anon, authenticated;
create trigger trg_zz_moderate_customer_review before insert on public.customer_reviews
for each row execute function private.moderate_customer_review();

drop policy if exists "verified customers publish reviews" on public.customer_reviews;
create policy "verified customers submit reviews for moderation"
on public.customer_reviews for insert to authenticated
with check ((select auth.uid()) is not null and active = false and sort_order = 0
  and rating between 1 and 5 and language in ('ar','en','he'));

notify pgrst, 'reload schema';
