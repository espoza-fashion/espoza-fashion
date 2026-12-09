create table private.storefront_size_returns (
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  color text not null default '',
  source text not null check (source in ('size','variant')),
  returned_at timestamptz not null default clock_timestamp(),
  primary key (product_id, size, color, source)
);

alter table private.storefront_size_returns enable row level security;
revoke all on private.storefront_size_returns from public, anon, authenticated;
create index storefront_size_returns_recent on private.storefront_size_returns(returned_at desc);

create function private.record_storefront_size_return()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  option_color text := '';
  option_source text := 'size';
begin
  if tg_table_name='variant_inventory_history' then
    -- The administrator stock RPC records the adjustment before replacing the variant rows.
    if new.reason<>'adjustment' or new.delta<=0 or not exists(
      select 1 from public.product_variant_inventory v
      where v.product_id=new.product_id and v.size=new.size and v.color=new.color and v.stock=0
    ) then return null; end if;
    option_color:=new.color;
    option_source:='variant';
  else
    if old.stock is distinct from 0 or not coalesce(new.stock>0,false) then return null; end if;
    if tg_table_name='product_variant_inventory' then
      option_color:=new.color;
      option_source:='variant';
    end if;
  end if;
  insert into private.storefront_size_returns(product_id,size,color,source)
  values(new.product_id,new.size,option_color,option_source)
  on conflict(product_id,size,color,source)
    do update set returned_at=excluded.returned_at;
  return null;
end;
$$;
revoke all on function private.record_storefront_size_return() from public,anon,authenticated;

create trigger espoza_record_recent_size_return after update of stock on public.product_sizes
for each row execute function private.record_storefront_size_return();

create trigger espoza_record_recent_variant_return after update of stock on public.product_variant_inventory
for each row execute function private.record_storefront_size_return();

create trigger espoza_record_recent_variant_adjustment after insert on private.variant_inventory_history
for each row execute function private.record_storefront_size_return();

create function private.storefront_recent_size_returns()
returns table(product_id uuid, sizes text[], returned_at timestamptz)
language sql stable security definer set search_path='' as $$
  select r.product_id, array_agg(distinct r.size order by r.size), max(r.returned_at)
  from private.storefront_size_returns r
  join public.products p on p.id=r.product_id and p.active and p.archived_at is null
    and (p.stock is null or p.stock>0)
  where r.returned_at>=now()-interval '14 days'
    and (
      exists (
        select 1 from public.product_variant_inventory v
        where v.product_id=r.product_id and v.size=r.size and v.stock>0
          and (r.source='size' or v.color=r.color)
      ) or (
        r.source='size'
        and not exists(select 1 from public.product_variant_inventory v where v.product_id=r.product_id)
        and exists (
          select 1 from public.product_sizes s where s.product_id=r.product_id and s.size=r.size and s.stock>0
        )
      )
    )
  group by r.product_id
  order by max(r.returned_at) desc,r.product_id
$$;

create function public.espoza_recent_size_returns()
returns table(product_id uuid, sizes text[], returned_at timestamptz)
language sql stable security invoker set search_path=''
begin atomic
  select * from private.storefront_recent_size_returns();
end;

revoke all on function private.storefront_recent_size_returns(),public.espoza_recent_size_returns()
from public,anon,authenticated;
grant execute on function private.storefront_recent_size_returns(),public.espoza_recent_size_returns() to anon,authenticated;

notify pgrst,'reload schema';
