-- Tests actual inventory transitions and public visibility. All fixture changes roll back.
begin;

insert into public.products(id,name,category,price,active,stock)
values ('c6020000-0000-0000-0000-000000000001','Operations verification','dresses',100,true,null);

insert into public.product_sizes(product_id,size,stock)
values
  ('c6020000-0000-0000-0000-000000000001','S',0),
  ('c6020000-0000-0000-0000-000000000001','M',3),
  ('c6020000-0000-0000-0000-000000000001','L',1);

update public.product_sizes set stock=3 where product_id='c6020000-0000-0000-0000-000000000001' and size in ('S','L');
do $$
begin
 if has_table_privilege('anon','private.storefront_size_returns','SELECT') then raise exception 'Raw return events were exposed'; end if;
end;
$$;
set local role anon;
do $$
declare returned text[];
begin
 select sizes into returned from public.espoza_recent_size_returns() where product_id='c6020000-0000-0000-0000-000000000001';
 if returned is distinct from array['S']::text[] then raise exception 'Expected only a verified return from zero'; end if;
end;
$$;
reset role;

update public.product_sizes set stock=0 where product_id='c6020000-0000-0000-0000-000000000001' and size='S';

insert into public.product_variant_inventory(product_id,size,color,stock) values
  ('c6020000-0000-0000-0000-000000000001','S','Black',0),
  ('c6020000-0000-0000-0000-000000000001','M','Black',1);

-- The managed-stock RPC logs the adjustment before replacing its rows.
insert into private.variant_inventory_history(product_id,size,color,delta,reason)
values ('c6020000-0000-0000-0000-000000000001','S','Black',2,'adjustment');
delete from public.product_variant_inventory where product_id='c6020000-0000-0000-0000-000000000001' and size='S';
insert into public.product_variant_inventory(product_id,size,color,stock)
values ('c6020000-0000-0000-0000-000000000001','S','Black',2);

do $$
begin
 if (select sizes from public.espoza_recent_size_returns() where product_id='c6020000-0000-0000-0000-000000000001') is distinct from array['S']::text[]
 then raise exception 'The return from managed inventory was missed'; end if;
end;
$$;

update public.product_variant_inventory set stock=0 where product_id='c6020000-0000-0000-0000-000000000001' and size='S';
do $$
begin
 if exists(select 1 from public.espoza_recent_size_returns() where product_id='c6020000-0000-0000-0000-000000000001')
 then raise exception 'Sold out stock still appeared as returned'; end if;
end;
$$;

update public.product_variant_inventory set stock=4 where product_id='c6020000-0000-0000-0000-000000000001' and size='S';
update private.storefront_size_returns set returned_at=now()-interval '15 days' where product_id='c6020000-0000-0000-0000-000000000001';
do $$
begin
 if exists(select 1 from public.espoza_recent_size_returns() where product_id='c6020000-0000-0000-0000-000000000001')
 then raise exception 'An expired return was still promoted'; end if;
end;
$$;

select 'Storefront size return assertions passed' as result;
rollback;
