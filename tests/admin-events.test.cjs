const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('same-page events stay distinct and links stay inside admin scope',async()=>{
  const listeners={},seen=[],urls=[];
  const self={addEventListener:(k,f)=>listeners[k]=f,
    registration:{scope:'https://example.org/admin/',showNotification:(title,o)=>seen.push(o)},
    clients:{matchAll:async()=>[],openWindow:url=>urls.push(url)}};
  vm.runInNewContext(fs.readFileSync('admin/sw.js','utf8'),{self,URL,URLSearchParams});
  for(const eventId of ['a','b','b']){
    listeners.push({data:{json:()=>({kind:'admin-activity',page:'reports',eventId})},waitUntil(){}});
  }
  assert.notEqual(seen[0].tag,seen[1].tag);
  assert.equal(seen[1].tag,seen[2].tag);
  for(const page of ['reports','https://external.invalid']){
    let task;
    listeners.notificationclick({notification:{data:{page},close(){}},waitUntil:p=>task=p});
    await task;
  }
  assert.deepEqual(urls,['https://example.org/admin/#page=reports','https://example.org/admin/']);
});

test('admin inline scripts compile and device test targets only this subscription',async()=>{
  const html=fs.readFileSync('admin/index.html','utf8');
  for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(match[1]);
  let click,request;
  const button={addEventListener:(name,fn)=>click=fn};
  const context={$:()=>button,adminAuthSession:true,orderNotificationsEnabled:()=>true,
    requireAdminSession:async()=>({}),getAdminPushRegistration:async()=>({pushManager:{getSubscription:async()=>({endpoint:'device'})}}),
    callAdminPush:async payload=>{request=payload;return {sent:1}},adminLanguage:'ar',toast(){},renderOrderNotificationButton(){}};
  vm.runInNewContext(html.slice(html.indexOf('$("testAdminPush").addEventListener'),html.indexOf('$("adminOrderNotifications").addEventListener')),context);
  await click({currentTarget:button});
  assert.deepEqual({...request},{action:'test',endpoint:'device'});
  context.adminAuthSession=null;request=null;
  await click({currentTarget:button});
  assert.equal(request,null);
});
