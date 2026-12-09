-- The verified lookup retains compatibility with earlier tracking UUIDs and order IDs.
revoke all on function public.espoza_track_order(uuid),private.track_order(uuid) from public,anon,authenticated;

create or replace function private.checkout_order(p_request_id uuid, p_order jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  saved_id uuid;
  saved_code text;
  saved_created_at timestamptz;
  saved_campaign text := left(nullif(btrim(p_order->>'campaign'),''),80);
begin
  saved_id := private.create_checkout_order_once(p_request_id, p_order - 'first_touch' - 'last_touch' - 'campaign');
  insert into private.order_checkout_details(order_id, country_code, city, email, first_touch, last_touch)
  values (saved_id, nullif(p_order->>'country_code',''), nullif(p_order->>'city',''), nullif(p_order->>'email',''),
          nullif(p_order->>'first_touch',''), nullif(p_order->>'last_touch',''))
  on conflict (order_id) do nothing;
  if found then
    update private.order_tracking_refs set campaign=saved_campaign where order_id=saved_id;
  end if;
  select r.code,o.created_at into strict saved_code,saved_created_at
  from public.orders o join private.order_tracking_refs r on r.order_id=o.id where o.id=saved_id;
  return jsonb_build_object('id',saved_id,'tracking_code',saved_code,'created_at',saved_created_at);
end;
$$;

create or replace function private.financial_period(p_from date,p_to date)
returns jsonb language sql stable security definer set search_path = '' as $$
with bounds as (
  select p_from::timestamp at time zone 'Asia/Hebron' as start_at, (p_to+1)::timestamp at time zone 'Asia/Hebron' as stop_at
), recognized as (
  select o.id, o.total, o.discount, o.items, h.date_at, coalesce(d.last_touch,'unattributed') as channel, r.campaign
  from public.orders o
  left join lateral (
    select coalesce(min(changed_at),case when o.status='completed' then o.created_at end) as date_at
    from private.order_status_history where order_id=o.id and status='completed'
  ) h on true
  left join private.order_checkout_details d on d.order_id=o.id
  left join private.order_tracking_refs r on r.order_id=o.id
  cross join bounds b
  where h.date_at>=b.start_at and h.date_at<b.stop_at
), adjustments as (
  select a.* from private.order_adjustments a cross join bounds b where a.recorded_at>=b.start_at and a.recorded_at<b.stop_at
), sales_days as (
  select (date_at at time zone 'Asia/Hebron')::date as report_day,sum(total) sales from recognized group by 1
), refund_days as (
  select (recorded_at at time zone 'Asia/Hebron')::date as report_day,sum(refund) refunds from adjustments group by 1
), chart as (
  select (p_from + s.step) as report_day,coalesce(d.sales,0) sales,coalesce(a.refunds,0) refunds,
    coalesce(d.sales,0)-coalesce(a.refunds,0) net
  from generate_series(0,p_to-p_from) s(step)
  left join sales_days d on d.report_day=p_from+s.step
  left join refund_days a on a.report_day=p_from+s.step
), sources as (
  select channel,campaign,count(*) orders,coalesce(sum(total),0) sales from recognized group by channel,campaign
), best as (
  select coalesce(p.name,left(coalesce(i.item->>'name',i.item->>'product_name'),200)) name,
    p.name_en,p.name_he, sum((coalesce(i.item->>'qty',i.item->>'quantity'))::int) units
  from recognized r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.items)='array' then r.items else '[]'::jsonb end) i(item)
  left join public.products p on p.id::text=i.item->>'product_id'
  where coalesce(i.item->>'qty',i.item->>'quantity') ~ '^[1-9][0-9]{0,5}$'
  group by 1,2,3,p.id order by units desc,name limit 20
)
select jsonb_build_object(
  'sales',(select coalesce(sum(sales),0) from chart),
  'discounts',(select coalesce(sum(discount),0) from recognized),
  'refunds',(select coalesce(sum(refunds),0) from chart),
  'net',(select coalesce(sum(net),0) from chart),
  'completed_orders',(select count(*) from recognized),
  'average_order',(select round(avg(total),2) from recognized),
  'exchanges',(select count(distinct order_id) from adjustments where kind='exchange'),
  'returns',(select count(distinct order_id) from adjustments where kind='return'),
  'cancelled',(select count(distinct cancelled.order_id) from (
    select h.order_id,h.changed_at from private.order_status_history h where h.status='cancelled'
    union all
    select o.id,o.created_at from public.orders o where o.status='cancelled' and not exists (
      select 1 from private.order_status_history h where h.order_id=o.id and h.status='cancelled'
    )
  ) cancelled cross join bounds b where cancelled.changed_at>=b.start_at and cancelled.changed_at<b.stop_at),
  'days',(select jsonb_agg(to_jsonb(chart) order by report_day) from chart),
  'sources',(select coalesce(jsonb_agg(to_jsonb(sources) order by sales desc,channel,campaign),'[]') from sources),
  'best_selling',(select coalesce(jsonb_agg(to_jsonb(best) order by units desc,name),'[]') from best)
);
$$;

create function private.save_season(p_template text,p_settings jsonb,p_activate boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  saved jsonb;
  key_path text[];
  next_value jsonb;
begin
  if auth.uid() is null or private.is_admin() is not true then raise exception using errcode='42501'; end if;
  if p_template is null or p_template not in ('base','christmas','fitr','adha') then raise exception 'Unknown season'; end if;
  if p_activate is true then
    key_path:=array['active'];
    next_value:=to_jsonb(p_template);
  else
    if jsonb_typeof(p_settings) is distinct from 'object' or octet_length(p_settings::text)>5000
      or coalesce(p_settings->>'color','') !~ '^#[a-fA-F0-9]{6}$'
      or jsonb_typeof(p_settings->'messages') is distinct from 'object'
      or (coalesce(p_settings->>'background','')<>'' and coalesce(p_settings->>'background','') !~ '^https://')
      or length(coalesce(p_settings->>'background',''))>1500
      or jsonb_typeof(p_settings->'ornaments') is distinct from 'boolean'
      or jsonb_typeof(p_settings->'motion') is distinct from 'boolean'
    then raise exception 'Invalid season settings'; end if;
    if exists (select 1 from jsonb_each(p_settings->'messages') t where t.key not in ('ar','en','he')
        or jsonb_typeof(t.value)<>'string' or length(t.value #>> '{}')>100)
    then raise exception 'Invalid season greeting'; end if;
    key_path:=array['templates',p_template];
    next_value:=jsonb_build_object('color',p_settings->'color','background',p_settings->'background',
      'messages',p_settings->'messages','ornaments',p_settings->'ornaments','motion',p_settings->'motion');
  end if;
  insert into public.store_settings as s(key,value)
  values('espoza_seasons',jsonb_set('{"active":"base","templates":{}}',key_path,next_value,true))
  on conflict(key) do update set value=jsonb_set(
    jsonb_build_object(
      'active',coalesce(s.value->>'active','base'),
      'templates',case when jsonb_typeof(s.value->'templates')='object' then s.value->'templates' else '{}'::jsonb end
    ),key_path,next_value,true)
  returning s.value into saved;
  return saved;
end;
$$;

create function public.espoza_save_season(p_template text,p_settings jsonb,p_activate boolean)
returns jsonb language sql security invoker set search_path = ''
return private.save_season(p_template,p_settings,p_activate);

revoke all on function private.save_season(text,jsonb,boolean),public.espoza_save_season(text,jsonb,boolean) from public,anon,authenticated;
grant execute on function private.save_season(text,jsonb,boolean),public.espoza_save_season(text,jsonb,boolean) to authenticated;

notify pgrst,'reload schema';
