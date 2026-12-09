create sequence private.espoza_tracking_number as bigint minvalue 1;

create table private.order_tracking_refs (
  order_id uuid primary key references public.orders(id) on delete cascade,
  code text not null unique default ('ESPOZA' || nextval('private.espoza_tracking_number'::regclass)),
  campaign text check (length(campaign) <= 80)
);
alter table private.order_tracking_refs enable row level security;

insert into private.order_tracking_refs (order_id)
select id from public.orders order by created_at, id;

create function private.assign_espoza_tracking_code()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.order_tracking_refs(order_id) values (new.id);
  return new;
end;
$$;
revoke all on function private.assign_espoza_tracking_code() from public, anon, authenticated;

create trigger assign_espoza_tracking_code after insert on public.orders
for each row execute function private.assign_espoza_tracking_code();

create table private.order_tracking_attempts (
  order_id uuid primary key references private.order_tracking_refs(order_id) on delete cascade,
  window_start timestamptz not null,
  attempts smallint not null
);
alter table private.order_tracking_attempts enable row level security;

create function private.espoza_order_phone(p_phone text, p_country text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  digits text := regexp_replace(translate(left(coalesce(p_phone,''),40), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[^0-9]', '', 'g');
  country text := p_country;
begin
  if digits like '00%' then digits := substr(digits,3); end if;
  if digits ~ '^(970|972)[0-9]{8,10}$' then
    country := '+' || left(digits,3);
    digits := substr(digits,4);
  end if;
  if digits like '0%' then digits := substr(digits,2); end if;
  if digits !~ '^[1-9][0-9]{7,8}$' then return null; end if;
  if country is null then
    country := case when digits ~ '^5[69][0-9]{7}$' then '+970'
      when digits ~ '^5[0123458][0-9]{7}$' then '+972' end;
  end if;
  if country not in ('+970','+972') then return null; end if;
  return country || digits;
end;
$$;

create function private.track_order_verified(p_code text,p_phone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  lookup_code text := upper(btrim(coalesce(p_code,'')));
  requested_phone text := private.espoza_order_phone(p_phone,null);
  target record;
  used smallint;
  cutoff timestamptz := clock_timestamp() - interval '10 minutes';
begin
  if requested_phone is null or p_phone !~ '^(\+|00)?(970|972)' then return null; end if;
  if lookup_code ~ '^ESPOZA[1-9][0-9]{0,18}$' then
    select o.id,o.phone,d.country_code into target
    from private.order_tracking_refs r join public.orders o on o.id=r.order_id
    left join private.order_checkout_details d on d.order_id=o.id where r.code=lookup_code;
  elsif lookup_code ~ '^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$' then
    select o.id,o.phone,d.country_code into target
    from public.orders o left join private.order_checkout_details d on d.order_id=o.id
    where o.id=coalesce((select order_id from private.order_checkout_details where tracking_code=lookup_code::uuid),lookup_code::uuid);
  else return null;
  end if;
  if target.id is null then return null; end if;
  insert into private.order_tracking_attempts as a(order_id,window_start,attempts)
  values (target.id,clock_timestamp(),1)
  on conflict(order_id) do update set
    window_start=case when a.window_start<cutoff then excluded.window_start else a.window_start end,
    attempts=case when a.window_start<cutoff then 1 else least(a.attempts+1,13) end
  returning attempts into used;
  if used>12 or private.espoza_order_phone(target.phone,target.country_code) is distinct from requested_phone then return null; end if;
  delete from private.order_tracking_attempts where order_id=target.id;
  return private.track_order(target.id);
end;
$$;

create function public.espoza_track_order_verified(p_code text,p_phone text)
returns jsonb language sql security invoker set search_path = ''
return private.track_order_verified(p_code,p_phone);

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
  update private.order_tracking_refs set campaign=saved_campaign
  where order_id=saved_id and order_tracking_refs.campaign is null;
  select r.code,o.created_at into strict saved_code,saved_created_at
  from public.orders o join private.order_tracking_refs r on r.order_id=o.id where o.id=saved_id;
  return jsonb_build_object('id',saved_id,'tracking_code',saved_code,'created_at',saved_created_at);
end;
$$;

create table private.order_adjustments (
  id uuid primary key,
  order_id uuid not null references public.orders(id) on delete restrict,
  kind text not null check (kind in ('return','exchange')),
  refund numeric(12,2) not null check (refund >= 0),
  recorded_at timestamptz not null default clock_timestamp(),
  recorded_by uuid not null,
  note text check (length(note)<=500)
);
alter table private.order_adjustments enable row level security;
create index order_adjustments_order on private.order_adjustments(order_id);
create index order_adjustments_recorded_at on private.order_adjustments(recorded_at);

create function private.add_order_adjustment(p_id uuid,p_order_id uuid,p_kind text,p_refund numeric,p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  previous private.order_adjustments;
  order_total numeric;
  current_status text;
begin
  if auth.uid() is null or private.is_admin() is not true then raise exception using errcode='42501'; end if;
  if p_kind not in ('return','exchange') or p_refund is null or p_refund < 0
    or p_refund > 9999999999.99 or round(p_refund,2)<>p_refund
    or length(coalesce(p_note,''))>500 then raise exception 'Invalid adjustment'; end if;
  select total,status into strict order_total,current_status from public.orders where id=p_order_id for update;
  select * into previous from private.order_adjustments where id=p_id;
  if found then
    if previous.order_id=p_order_id and previous.kind=p_kind and previous.refund=p_refund
      and previous.note is not distinct from nullif(btrim(p_note),'') then return; end if;
    raise exception 'Adjustment reference already exists';
  end if;
  if current_status is distinct from 'completed' and not exists (
    select 1 from private.order_status_history where order_id=p_order_id and status='completed'
  ) then raise exception 'Record the delivery before adding a return or exchange'; end if;
  if order_total is null or p_refund + (select coalesce(sum(refund),0) from private.order_adjustments where order_id=p_order_id)>order_total
  then raise exception 'Returns exceed the order total'; end if;
  insert into private.order_adjustments(id,order_id,kind,refund,recorded_by,note)
  values(p_id,p_order_id,p_kind,p_refund,auth.uid(),nullif(btrim(p_note),''));
  insert into private.order_status_history(order_id,status)
  values(p_order_id,case when p_kind='return' then 'returned' else 'exchanged' end);
end;
$$;

create function public.espoza_add_order_adjustment(p_id uuid,p_order_id uuid,p_kind text,p_refund numeric,p_note text)
returns void language sql security invoker set search_path = ''
return private.add_order_adjustment(p_id,p_order_id,p_kind,p_refund,p_note);

create or replace function private.admin_checkout_details(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = ''
return (
  select coalesce(to_jsonb(d),'{}'::jsonb) || jsonb_build_object(
    'tracking_code',r.code,
    'history',coalesce((select jsonb_agg(jsonb_build_object('status',h.status,'changed_at',h.changed_at,'note',h.customer_note) order by h.id desc)
      from private.order_status_history h where h.order_id=r.order_id),'[]'::jsonb),
    'adjustments',coalesce((select jsonb_agg(jsonb_build_object('kind',a.kind,'refund',a.refund,'note',a.note,'recorded_at',a.recorded_at) order by a.recorded_at desc)
      from private.order_adjustments a where a.order_id=r.order_id),'[]'::jsonb)
  )
  from private.order_tracking_refs r left join private.order_checkout_details d on d.order_id=r.order_id
  where r.order_id=p_order_id and auth.uid() is not null and private.is_admin()
);

create function private.financial_period(p_from date,p_to date)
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
  'cancelled',(select count(distinct h.order_id) from private.order_status_history h cross join bounds b
     where h.status='cancelled' and h.changed_at>=b.start_at and h.changed_at<b.stop_at),
  'days',(select jsonb_agg(to_jsonb(chart) order by report_day) from chart),
  'sources',(select coalesce(jsonb_agg(to_jsonb(sources) order by sales desc,channel,campaign),'[]') from sources),
  'best_selling',(select coalesce(jsonb_agg(to_jsonb(best) order by units desc,name),'[]') from best)
);
$$;

create function private.operations_report(p_from date,p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.is_admin() is not true then raise exception using errcode='42501'; end if;
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>365
    or p_from<date '2000-01-01' or p_to>date '2100-01-01' then raise exception 'Invalid reporting period'; end if;
  return private.admin_commerce_report(p_from,p_to) ||
    private.financial_period(p_from,p_to) ||
    jsonb_build_object('comparison',private.financial_period(p_from-(p_to-p_from+1),p_from-1));
end;
$$;

create function public.espoza_operations_report(p_from date,p_to date)
returns jsonb language sql stable security invoker set search_path = ''
return private.operations_report(p_from,p_to);

create table public.admin_crm_profiles (
  customer_id uuid primary key references public.customers(id) on delete cascade,
  stage text not null default 'new' check(stage in ('new','active','vip','follow_up')),
  note text not null default '' check(length(note)<=2000)
);
alter table public.admin_crm_profiles enable row level security;
revoke all on public.admin_crm_profiles from public,anon,authenticated;
grant select,insert,update on public.admin_crm_profiles to authenticated;
create policy "administrators manage CRM" on public.admin_crm_profiles for all to authenticated
using (private.is_admin()) with check (private.is_admin());

create function private.integration_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.is_admin() is not true then raise exception using errcode='42501'; end if;
  return jsonb_build_object(
    'checked_at',now(),
    'orders_at',(select max(created_at) from public.orders),
    'product_storage',(select exists(select 1 from storage.buckets where id='product-images')),
    'images_at',(select max(updated_at) from storage.objects where bucket_id='product-images'),
    'push_subscriptions',(select count(*) from private.admin_push_subscriptions),
    'push_registered_at',(select max(updated_at) from private.admin_push_subscriptions),
    'push_last_dispatch',(select to_jsonb(r) from (
      select created as at,status_code as status,
        case when content ~ '^\s*\{.*"removed"' then content::jsonb->>'sent' end as sent
      from net._http_response where content ~ '^\s*\{.*"removed"' order by created desc limit 1
    ) r)
  );
end;
$$;
create function public.espoza_integration_status()
returns jsonb language sql stable security invoker set search_path = ''
return private.integration_status();

revoke all on function private.espoza_order_phone(text,text), private.financial_period(date,date)
from public,anon,authenticated;
revoke all on function private.track_order_verified(text,text), public.espoza_track_order_verified(text,text),
  private.add_order_adjustment(uuid,uuid,text,numeric,text), public.espoza_add_order_adjustment(uuid,uuid,text,numeric,text),
  private.operations_report(date,date), public.espoza_operations_report(date,date),
  private.integration_status(), public.espoza_integration_status()
from public,anon,authenticated;
grant execute on function private.track_order_verified(text,text), public.espoza_track_order_verified(text,text) to anon,authenticated;
grant execute on function private.add_order_adjustment(uuid,uuid,text,numeric,text), public.espoza_add_order_adjustment(uuid,uuid,text,numeric,text),
  private.operations_report(date,date), public.espoza_operations_report(date,date),
  private.integration_status(), public.espoza_integration_status() to authenticated;

notify pgrst,'reload schema';
