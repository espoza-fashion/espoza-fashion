const test=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const code=require('node:module').stripTypeScriptTypes(fs.readFileSync('supabase/functions/espoza-admin-push/index.ts','utf8').replace(/^import .*$/gm,''))
const origin='https://espoza-fashion.pages.dev'
for(const team of [false,true])test('Scheduled dispatch once, team='+team,async()=>{
 let handler,claimed=false,events=[],payloads=[]
 const job=crypto.randomUUID(),user=crypto.randomUUID(),key='a'.repeat(43)
 const db={async rpc(name,args){
  if(name.endsWith('dispatch_token'))return {data:'mock'}
  if(name.endsWith('get_vapid'))return {data:{kty:'EC',crv:'P-256',x:key,y:key,d:key}}
  if(name.endsWith('worker')){
   events.push(args)
   if(args.op==='claim'){
    if(claimed)return {data:null}
    claimed=true
    return {data:{recipient:team?null:user}}
   }
   return {data:true}
  }
  assert.equal(name,'espoza_admin_push_list_'+(team?'':'user_')+'subscriptions')
  if(!team)assert.equal(args.p_user_id,user)
  return {data:[{endpoint:'https://fcm.googleapis.com/mock',keys:{p256dh:'B'+'a'.repeat(86),auth:'a'.repeat(22)}}]}
 }}
 vm.runInNewContext(code,{Deno:{env:{get:()=>''},serve:h=>handler=h},createClient:()=>db,URL,Request,Response,Headers,AbortSignal,crypto,Buffer,TextEncoder,console,
 webpush:{generateRequestDetails(s,p){payloads.push(JSON.parse(p));return {...s,body:Buffer.alloc(0)}}},fetch:async()=>new Response()})
 const call=(token,body={type:'scheduled',job},site=origin)=>handler(new Request(origin,{method:'POST',headers:{Origin:site,'X-Espoza-Push-Token':token},body:JSON.stringify(body)}))
 assert.equal((await call('bad')).status,401)
 assert.equal(events.length,0)
 assert.equal((await (await call('mock')).json()).sent,1)
 assert.equal((await (await call('mock')).json()).skipped,true)
 assert.equal(payloads.length,1)
 assert.equal(payloads[0].receipt,events[1].key_id)
 assert.equal(events[3].detail,'accepted')
 const click={action:'click',receipt:payloads[0].receipt}
 assert.equal((await call('',click,'https://example.org')).status,403)
 assert.equal((await call('',click)).status,200)
 assert.deepEqual(events.map(x=>x.op),['claim','attempt','accepted','finish','claim','clicked'])
})
test('Service worker restricts images and opens admin alerts on click',async()=>{
 const handlers={},posts=[],links=[],display=[],pending=[]
 const scope=origin+'/admin/',receipt=crypto.randomUUID()
 vm.runInNewContext(fs.readFileSync('admin/sw.js','utf8'),{URL,URLSearchParams,fetch:async(u,opt)=>posts.push(JSON.parse(opt.body)),self:{
 registration:{scope,showNotification:(t,o)=>display.push(o)},clients:{matchAll:async()=>[],openWindow:u=>links.push(u)},addEventListener:(k,f)=>handlers[k]=f}})
 const waitUntil=p=>pending.push(p),local='images/hero/'+crypto.randomUUID()+'-960.webp'
 for(const image of [local,'https://example.org/tracker'])handlers.push({waitUntil,data:{json:()=>({image,receipt,page:'alerts'})}})
 assert.equal(display[0].image,origin+'/'+local)
 assert.equal(display[1].image,undefined)
 handlers.notificationclick({waitUntil,notification:{close(){},data:display[0].data}})
 await Promise.all(pending)
 assert.deepEqual(posts,[{action:'click',receipt}])
 assert.deepEqual(links,[scope+'#page=alerts'])
})
test('Chat disposal only uses queued paths and acknowledges successful storage cleanup',async()=>{
 let handler,fail=true,acks=0,calls=0
 const path=crypto.randomUUID()
 const db={async rpc(name,args){
  if(name.endsWith('dispatch_token'))return {data:'mock'}
  assert.equal(name,'espoza_chat_disposals')
  if(!args)return {data:[path]}
  assert.deepEqual(args.done,[path])
  acks++
  return {data:true}
 },storage:{from(bucket){
  assert.equal(bucket,'espoza-private-support')
  return {async remove(paths){calls++;assert.deepEqual(paths,[path]);return {error:fail}}}
 }}}
 vm.runInNewContext(code,{Deno:{env:{get:()=>''},serve:h=>handler=h},createClient:()=>db,URL,Request,Response,Headers,crypto,TextEncoder})
 const call=token=>handler(new Request(origin,{method:'POST',headers:{'X-Espoza-Push-Token':token},body:JSON.stringify({type:'chat_cleanup',done:[crypto.randomUUID()]})}))
 assert.equal((await call('bad')).status,401)
 assert.equal(calls,0)
 assert.equal((await call('mock')).status,503)
 assert.equal(acks,0)
 fail=false
 assert.equal((await call('mock')).status,200)
 assert.equal(acks,1)
})
