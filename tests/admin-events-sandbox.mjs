// Run locally with @electric-sql/pglite. No connection to Supabase or push services.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
await db.exec(`
create schema private; create schema vault; create schema net; create schema auth;
create role anon; create role authenticated;
create function auth.uid() returns uuid language sql as 'select gen_random_uuid()';
create function private.is_admin() returns boolean language sql as 'select true';
create table vault.decrypted_secrets(name text,decrypted_secret text);
insert into vault.decrypted_secrets values('espoza_admin_push_dispatch','mock');
create table sent(payload jsonb);
create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer)
returns void language sql as 'insert into public.sent values(body)';
create table public.admin_users(user_id uuid);
create table public.admin_daily_costs(day date,goods numeric);
create table private.stock_waitlist(id uuid,contacted_at timestamptz,phone text);
create table private.admin_activity_log(actor_user_id uuid,operation text,table_name text,record_key text,previous_status text,current_status text);
`);
await db.exec(readFileSync('supabase/migrations/20261219173000_distinct_admin_events.sql','utf8'));
await db.exec(`
create trigger push after insert on private.admin_activity_log for each row execute function private.enqueue_admin_activity_push();
begin;
insert into public.admin_daily_costs values(current_date,12345),(current_date-1,12345);
update public.admin_daily_costs set goods=goods;
insert into private.stock_waitlist values(gen_random_uuid(),null,'private-contact');
update private.stock_waitlist set contacted_at=now();
insert into public.admin_users values(gen_random_uuid());
delete from public.admin_users;
insert into private.admin_activity_log(operation,table_name) values('insert','orders');
commit;
begin; insert into public.admin_users values(gen_random_uuid()); rollback;
`);
const {rows}=await db.query('select payload from sent');
assert.equal(rows.length,6);
assert.equal(new Set(rows.map(r=>r.payload.event_id)).size,6);
assert.doesNotMatch(JSON.stringify(rows),/private-contact|12345|mock/);
await db.close();
console.log('Passed isolated event checks');
