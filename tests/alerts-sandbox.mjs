import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite(), uid=crypto.randomUUID(), id=()=>crypto.randomUUID()
const run=s=>db.exec(s),one=async(s,p=[])=>Object.values((await db.query(s,p)).rows[0])[0]
await run(`
create role authenticated;create role anon;create role service_role;
create schema private; create schema auth; create schema net;create schema vault; create schema cron;
create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;
create function auth.role() returns text language sql as $$select current_setting('test.role')$$;
create function private.is_admin() returns boolean language sql as $$select current_setting('test.admin')='yes'$$;
create table auth.users(id uuid,raw_app_meta_data jsonb);
insert into auth.users values('${uid}','{}');
create table public.admin_users(user_id uuid);insert into public.admin_users values('${uid}');
create table public.orders(status text);insert into public.orders values('new');
create table public.admin_work(kind text,state text,due_at timestamptz);
create table public.product_sizes(stock int,product_id uuid);
create table public.products(id uuid,active boolean,archived_at timestamptz);
create function private.record_admin_activity() returns trigger language plpgsql as $$begin return new;end$$;
create table cron.job(jobname text,active boolean);
create function cron.schedule(text,text,text) returns void language sql as $$insert into cron.job values($1,true)$$;
create table vault.decrypted_secrets(name text,decrypted_secret text);
insert into vault.decrypted_secrets values('espoza_admin_push_dispatch','mock');
create table public.mock_sends(payload jsonb);
create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer) returns void language sql as $$insert into public.mock_sends values($3)$$;
set test.admin='no';set test.role='authenticated';`)
await run(readFileSync('supabase/migrations/20261219215500_admin_alert_jobs.sql','utf8'))
const ctl=(op,key=null,c=null)=>one('select public.espoza_alert_control($1,$2,$3)',[op,key,c])
const work=(op,key,d=null)=>one('select public.espoza_alert_worker($1,$2,$3)',[op,key,d])
const cfg={title:'example',due:new Date(Date.now()+3600000).toISOString(),rule:'orders',threshold:1,team:false}
const tick=()=>run("update private.workflow_jobs set next_at=now(),due_at=now();select private.alert_tick()")
const state=k=>one('select state from private.workflow_jobs where id=$1',[k])
await run('set role anon');await assert.rejects(ctl('list'))
await run('set role authenticated');await assert.rejects(ctl('list'))
await run("set test.admin='yes'")
assert.equal((await ctl('list')).scheduled,true)
await assert.rejects(work('claim',id()))
await assert.rejects(ctl('save',id(),{...cfg,url:'no'}))
await assert.rejects(ctl('save',id(),{...cfg,rule:'custom'}))
for(const rule of ['low','tasks','orders','reminder'])
 assert.equal((await ctl('test',null,{...cfg,rule})).pass,['orders','reminder'].includes(rule))
const [a,b,c,d,e,f]=Array.from({length:6},id)
for(const k of [a,a,d,e])await ctl('save',k,cfg)
await ctl('cancel',d)
await ctl('save',b,{...cfg,threshold:2})
await ctl('save',c,{...cfg,team:true})
await assert.rejects(ctl('approve',c))
await run(`reset role; update auth.users set raw_app_meta_data='{"espoza_role":"owner"}'`)
await ctl('approve',c)
await tick()
assert.equal(await state(b),'skipped')
assert.equal(await state(d),'cancelled')
assert.equal(await one('select count(*)::int from mock_sends'),3)
await run("set test.role='service_role';set role service_role")
assert.equal((await work('claim',a)).recipient,uid)
assert.equal(await work('claim',a),null)
await work('finish',a,'accepted')
assert.equal((await work('claim',c)).recipient,null)
await work('finish',c,'no_subscribers')
await work('claim',e)
const token=id()
for(const op of ['attempt','accepted','clicked','clicked'])await work(op,token,'test')
await run('reset role;delete from vault.decrypted_secrets')
assert.deepEqual((await ctl('list')).counts,{attempts:1,accepted:1,clicked:1,failed:0})
await ctl('save',f,cfg)
for(let i=0;i<4;i++)await tick()
assert.equal(await state(e),'unknown')
assert.equal(await state(f),'failed')
assert.equal(await state(c),'failed')
assert.equal(await state(a),'accepted')
assert.equal(await one('select count(*)::int from mock_sends'),3)
await db.close()
console.log('Passed scheduler isolation, conditions, approval, retries, duplicate claims and receipts')
