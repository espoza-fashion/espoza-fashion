-- Run on a project with the Espoza migrations and at least one enrolled administrator.
-- All changes roll back. No test orders or messages are published.
begin;

with fixture_product as (
  select p.*,
    coalesce((select size from public.product_sizes where product_id=p.id order by sort_order limit 1),'') as selected_size,
    coalesce((select name from public.product_colors where product_id=p.id order by sort_order limit 1),'') as selected_color
  from public.products p where active and (p.stock is null or p.stock>3)
    and not exists (select 1 from public.product_variant_inventory v where v.product_id=p.id)
  order by p.id limit 1
), fixture_delivery as (
  select area_name,price from public.delivery_areas where active order by sort_order limit 1
)
insert into public.orders(id,customer_name,phone,region,address,items,subtotal,delivery_fee,total,discount,status,payment_status,source)
select fixture.id,'Operations verification',fixture.phone,d.area_name,'QA address - rollback',
  jsonb_build_array(jsonb_build_object('product_id',p.id,'name',p.name,'category',p.category,'price',p.price,
    'qty',1,'size',p.selected_size,'color',p.selected_color)),
  p.price,d.price,p.price+d.price,0,'new','cod','website'
from (values
  ('c9010000-0000-0000-0000-000000000001'::uuid,'+970599000001'),
  ('c9010000-0000-0000-0000-000000000002'::uuid,'+972500000002'),
  ('c9010000-0000-0000-0000-000000000003'::uuid,'+972500000003')
) fixture(id,phone) cross join fixture_product p cross join fixture_delivery d;

do $$
declare first_code text; second_code text; result jsonb;
begin
  select code into strict first_code from private.order_tracking_refs where order_id='c9010000-0000-0000-0000-000000000001';
  select code into strict second_code from private.order_tracking_refs where order_id='c9010000-0000-0000-0000-000000000002';
  if first_code !~ '^ESPOZA[0-9]+$' or substr(second_code,7)::bigint<=substr(first_code,7)::bigint then
    raise exception 'Tracking sequence did not produce unique increasing codes';
  end if;
  if public.espoza_track_order_verified(first_code,'+972599000001') is not null then raise exception 'Wrong phone was accepted'; end if;
  result:=public.espoza_track_order_verified(first_code,'+970 59-9000001');
  if result->>'status' is distinct from 'new' or result ?| array['phone','customer_name','address','total'] then
    raise exception 'Correct phone was rejected or the reply exposed private details';
  end if;
  if public.espoza_track_order_verified('c9010000-0000-0000-0000-000000000002','+972500000002') is null then
    raise exception 'Older order references do not work with the correct phone';
  end if;
end;
$$;

select set_config('qa.admin',jsonb_build_object('sub',user_id,'role','authenticated','aal','aal2')::text,true)
from public.admin_users limit 1;
select set_config('qa.period',((clock_timestamp() at time zone 'Asia/Hebron')::date)::text,true);
select set_config('request.jwt.claims',current_setting('qa.admin'),true);
select set_config('qa.baseline',public.espoza_operations_report(current_setting('qa.period')::date,current_setting('qa.period')::date)::text,true);

update public.orders set status='completed',subtotal=120,delivery_fee=0,total=100,discount=20
where id='c9010000-0000-0000-0000-000000000001';
update public.orders set status='completed',subtotal=60,delivery_fee=0,total=60,discount=0
where id='c9010000-0000-0000-0000-000000000002';
update public.orders set status='cancelled' where id='c9010000-0000-0000-0000-000000000003';

set local role authenticated;
select public.espoza_add_order_adjustment('c9020000-0000-0000-0000-000000000001','c9010000-0000-0000-0000-000000000001','return',20,'Internal QA note');
select public.espoza_add_order_adjustment('c9020000-0000-0000-0000-000000000001','c9010000-0000-0000-0000-000000000001','return',20,'Internal QA note');
select public.espoza_add_order_adjustment('c9020000-0000-0000-0000-000000000002','c9010000-0000-0000-0000-000000000002','exchange',5,null);

do $$
declare baseline jsonb:=current_setting('qa.baseline')::jsonb; report jsonb; day date:=current_setting('qa.period')::date;
begin
  begin
    perform public.espoza_add_order_adjustment('c9020000-0000-0000-0000-000000000003','c9010000-0000-0000-0000-000000000001','return',81,null);
    raise exception using errcode='XX001',message='Refund cap allowed more than the order total';
  exception when sqlstate 'P0001' then null;
  end;
  report:=public.espoza_operations_report(day,day);
  if (report->>'sales')::numeric-(baseline->>'sales')::numeric<>160 or
     (report->>'discounts')::numeric-(baseline->>'discounts')::numeric<>20 or
     (report->>'refunds')::numeric-(baseline->>'refunds')::numeric<>25 or
     (report->>'net')::numeric-(baseline->>'net')::numeric<>135 or
     (report->>'returns')::int-(baseline->>'returns')::int<>1 or
     (report->>'exchanges')::int-(baseline->>'exchanges')::int<>1 or
     (report->>'cancelled')::int-(baseline->>'cancelled')::int<>1 then
    raise exception 'Finance did not reconcile sales, adjustments and cancellations';
  end if;
  if (public.espoza_integration_status()->>'product_storage')::boolean is not true then
    raise exception 'Missing live product storage';
  end if;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"c9030000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
do $$
begin
  begin
    perform public.espoza_operations_report(current_date,current_date);
    raise exception using errcode='XX001',message='Customer could read financial report';
  exception when insufficient_privilege then null; end;
  begin
    perform public.espoza_add_order_adjustment('c9020000-0000-0000-0000-000000000010','c9010000-0000-0000-0000-000000000001','return',0,null);
    raise exception using errcode='XX001',message='Customer could write refund';
  exception when insufficient_privilege then null; end;
  if exists (select 1 from public.admin_crm_profiles) then raise exception 'Customer could read CRM'; end if;
  begin
    insert into public.admin_crm_profiles(customer_id,note) values ('c9030000-0000-0000-0000-000000000001','Never saved');
    raise exception using errcode='XX001',message='Customer could write CRM';
  exception when insufficient_privilege then null; end;
end;
$$;
reset role;
select 'ESPOZA operations assertions passed' as result;
rollback;
