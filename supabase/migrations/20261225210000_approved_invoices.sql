-- Only new approvals. Older receipts remain available through the existing RPC.
create sequence private.invoice_serial as bigint;
create table private.approved_invoices(
 order_id uuid primary key,
 customer_id uuid,
 issued_at timestamptz not null default now(),
 invoice_number text unique not null,
 snapshot jsonb not null
);
alter table private.approved_invoices enable row level security;
revoke all on private.approved_invoices from public, anon, authenticated;
revoke all on sequence private.invoice_serial from public, anon, authenticated;

create function private.freeze_invoice() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 n text;
 payload jsonb;
begin
 if exists(select from private.approved_invoices where order_id=new.id) then return new; end if;
 n:=nextval('private.invoice_serial')::text;
 -- Use the delivery amount agreed at checkout, never today's rate for an old order.
 select jsonb_build_object(
  'date',to_char(new.created_at at time zone 'Asia/Hebron','DD/MM/YYYY'),
  'tracking_code',r.code,'customer_name',new.customer_name,'phone',new.phone,
  'city',d.city,'address',new.address,'payment_status',new.payment_status,
  'region',jsonb_build_array(coalesce(a.area_name_ar,new.region),coalesce(a.area_name_en,new.region),coalesce(a.area_name_he,new.region)),
  'subtotal',new.subtotal,'delivery_fee',new.delivery_fee,'discount',coalesce(new.discount,0),'total',new.total,
  'items',(select jsonb_agg(x.item || jsonb_build_object('sku',coalesce(nullif(x.item->>'sku',''),p.sku)) order by x.pos)
    from jsonb_array_elements(new.items) with ordinality x(item,pos)
    left join public.products p on p.id::text=x.item->>'product_id')
 ) into strict payload
 from private.order_tracking_refs r
 left join private.order_checkout_details d on d.order_id=r.order_id
 left join lateral (select * from public.delivery_areas where area_name=new.region order by active desc,sort_order,id limit 1) a on true
 where r.order_id=new.id;
 insert into private.approved_invoices(order_id,customer_id,invoice_number,snapshot)
 values(new.id,new.customer_id,'INV-'||to_char(now() at time zone 'Asia/Hebron','YYYY')||'-'||lpad(n,greatest(4,length(n)),'0'),payload)
 on conflict(order_id) do nothing;
 return new;
end $$;
revoke all on function private.freeze_invoice() from public, anon, authenticated;
create trigger freeze_approved_invoice after insert or update of status on public.orders
for each row when(new.status='confirmed') execute function private.freeze_invoice();

create function private.read_invoice(p_order_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select i.snapshot || jsonb_build_object('number',i.invoice_number)
 from private.approved_invoices i
 where i.order_id=p_order_id and auth.uid() is not null and
 (private.is_admin() is true or exists (
 select from public.customers c join public.orders o on o.customer_id=c.id
 where o.id=i.order_id and c.id=i.customer_id and c.user_id=auth.uid()))
$$;
create function public.espoza_invoice(p_order_id uuid) returns jsonb
language sql stable security invoker set search_path=''
return private.read_invoice(p_order_id);
revoke execute on function private.read_invoice(uuid),public.espoza_invoice(uuid) from public,anon,authenticated;
grant execute on function private.read_invoice(uuid),public.espoza_invoice(uuid) to authenticated;
notify pgrst,'reload schema';
