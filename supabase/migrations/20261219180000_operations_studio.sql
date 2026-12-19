-- Internal work records. No publishing, spending or customer messaging side effects.
create table public.admin_work (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('task','supplier','purchase','campaign','content','template','reply','idea','cod')),
 title text not null check(length(trim(title)) between 1 and 120),
 body text not null default '' check(length(body)<=2000),
 english text not null default '' check(length(english)<=2000),
 hebrew text not null default '' check(length(hebrew)<=2000),
 state text not null default 'draft' check(state in ('draft','done','cancelled')),
 due_at timestamptz,
 assignee uuid references auth.users(id),
 product_id uuid references public.products(id),
 supplier_id uuid references public.admin_work(id),
 order_id uuid unique references public.orders(id),
 quantity integer check(quantity between 1 and 100000),
 agorot bigint check(agorot between 0 and 999999999999),
 revision integer not null default 1,
 updated_at timestamptz not null default now(),
 check ((kind='cod')=(order_id is not null)),
 check (kind not in ('cod','purchase','supplier','campaign','idea') or agorot is not null),
 check (kind<>'task' or (due_at is not null and assignee is not null)),
 check (kind<>'purchase' or (supplier_id is not null and quantity is not null)),
 check (kind not in ('content','purchase') or product_id is not null),
 check (kind not in ('content','campaign') or due_at is not null),
 check (kind not in ('template','reply','content','idea') or length(trim(body))>0)
);
alter table public.admin_work enable row level security;
revoke all on public.admin_work from public,anon,authenticated;
grant select,insert(id,kind,title,body,english,hebrew,state,due_at,assignee,product_id,supplier_id,order_id,quantity,agorot),
 update(title,body,english,hebrew,state,due_at,assignee,product_id,supplier_id,quantity,agorot)
 on public.admin_work to authenticated;
create policy admin_work_verified on public.admin_work for all to authenticated
 using ((select private.is_admin())) with check ((select private.is_admin()));
create index admin_work_kind_time on public.admin_work(kind,updated_at desc);
create function private.validate_admin_work() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if private.is_admin() is not true then raise insufficient_privilege; end if;
 if new.assignee is not null and not exists(select 1 from public.admin_users where user_id=new.assignee)
 then raise exception 'Unknown administrator'; end if;
 if new.supplier_id is not null and not exists(select 1 from public.admin_work where id=new.supplier_id and kind='supplier' and state<>'cancelled')
 then raise exception 'Supplier unavailable'; end if;
 if new.kind='cod' and not exists(select 1 from public.orders where id=new.order_id and status='completed')
 then raise exception 'Only delivered orders can be reconciled'; end if;
 if tg_op='UPDATE' then new.revision:=old.revision+1; end if;
 new.updated_at:=now();
 return new;
end;
$$;
revoke all on function private.validate_admin_work() from public,anon,authenticated;
create trigger validate_admin_work before insert or update on public.admin_work
 for each row execute function private.validate_admin_work();
create trigger espoza_admin_activity after insert or update on public.admin_work
 for each row execute function private.record_admin_activity();

create function private.studio_metrics(days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare since_at timestamptz;
begin
 if private.is_admin() is not true then raise insufficient_privilege; end if;
 if days is null or days not in (1,7,30,60,90,180) then raise exception 'Invalid period'; end if;
 since_at:=now()-make_interval(days=>days);
 return jsonb_build_object(
 'admins',(select jsonb_agg(user_id) from public.admin_users),
 'since',since_at,'until',now(),
 'demand',(select jsonb_agg(d) from (
 select product_id,size,color,count(*) requests,count(*) filter(where contacted_at is null) pending
 from private.stock_waitlist where created_at between since_at and now()
 group by product_id,size,color order by count(*) desc) d),
 'delivery',(with legs as (
 select order_id,min(changed_at) filter(where status='shipped') shipped,
 min(changed_at) filter(where status='completed') delivered
 from private.order_status_history where status in ('shipped','completed') group by order_id
 ) select jsonb_build_object('shipped',count(*),'delivered',count(*) filter(where delivered>=shipped),
 'hours',avg(extract(epoch from delivered-shipped)/3600) filter(where delivered>=shipped))
 from legs where shipped between since_at and now())
 );
end;
$$;
create function public.espoza_studio_metrics(days integer) returns jsonb
language sql stable security invoker set search_path=''
return private.studio_metrics(days);
revoke all on function private.studio_metrics(integer),public.espoza_studio_metrics(integer) from public,anon,authenticated;
grant execute on function private.studio_metrics(integer),public.espoza_studio_metrics(integer) to authenticated;
notify pgrst,'reload schema';
