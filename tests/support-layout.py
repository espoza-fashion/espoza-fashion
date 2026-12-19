"""Exercise both local pages with a closed network and synthetic sessions."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
def route(r):
    u=urlsplit(r.request.url)
    f=(root/u.path.lstrip('/')).resolve()
    if u.hostname=="fixture.test" and f.is_relative_to(root) and f.is_file():
        r.fulfill(path=f)
    elif u.hostname and u.hostname.endswith('.supabase.co'):
        r.fulfill(json=[],headers={'access-control-allow-origin':'*'})
    else:r.abort()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    for staff in [False,True]:
        p=b.new_page(service_workers='block',viewport={'width':360,'height':780})
        p.set_default_timeout(3500)
        p.route("**/*",route)
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.goto('https://fixture.test/'+('admin/' if staff else 'support/')+'index.html',wait_until='domcontentloaded')
        p.wait_for_timeout(500)
        print('admin',staff,errors,flush=True)
        p.evaluate("""staff=>{
          const actor=staff?'admin':'client',session={user:{id:actor}};
          let rows=[{id:1,staff:!staff,message:'<img src=x>',created_at:new Date().toISOString()}];
          window.receipts=[];window.sent=[];
          const api={
           auth:{getSession:async()=>({data:{session}}),onAuthStateChange:cb=>{window.end=()=>cb('SIGNED_OUT',null);return {data:{subscription:{unsubscribe(){}}}}}},
           channel:()=>({on:()=>({subscribe:fn=>{window.reconnect=()=>fn('SUBSCRIBED')}})}),removeChannel:async()=>{},
           from:()=>({select:()=>({order:()=>{const data=[{customer:'client',updated_at:'2026-01-01',last_id:rows.length,customer_seen:0,team_seen:0}];return {data,eq:()=>({data})}},eq:()=>({neq:()=>({data:[{title:"Greeting",body:"Hi"}]})})})}),
           rpc:async(name,v)=>{
            if(v.action==="inbox")return {data:[]};
            if(v.action==='send'){
             sent.push(v.request_id);
             if(sent.length===1)return {error:true};
             rows.push({id:2,staff,message:v.message,created_at:new Date().toISOString()});
            }
            if(v.action==='seen')receipts.push(v.cursor_id);
            return {data:rows.slice()};
           }
          };
          if(staff){
            adminAuthSession=session;lastAdminActivity=Date.now();requireAdminSession=async()=>session;
            document.getElementById("authGate").classList.add('hidden');document.querySelector('.shell').inert=false;
            Object.assign(sb,api);goPage("inbox");
          }else{
            EspozaSupport.close();getCustomerSupabase=()=>api;EspozaSupport.open();
          }
        }""",staff)
        if staff:
            p.select_option('#page-inbox > select','client')
            p.select_option('#page-inbox form select:first-child','0')
            assert p.input_value('.support-view textarea')=='Hi'

        p.wait_for_selector('.support-feed article')
        assert not p.locator('.support-feed img').count()
        assert '<img src=x>' in p.inner_text('.support-feed')
        p.wait_for_function("receipts.includes(1)")
        p.fill('.support-view textarea','hello')
        p.click('.support-view button[type=submit]')
        assert p.input_value('.support-view textarea')=='hello'
        p.click('.support-view button[type=submit]')
        p.wait_for_selector('.support-own')
        assert p.evaluate('sent.length===2 && sent[0]===sent[1]')
        p.evaluate('reconnect()')
        assert p.locator('.support-feed article').count()==2
        p.evaluate("""()=>{
          navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop:()=>window.stopped=true}]});
          window.MediaRecorder=class{
            static isTypeSupported(){return true}
            start(){this.state='recording'}
            stop(){this.state='inactive';this.onstop()}
          }
        }""")
        p.click('.support-view details summary')
        p.click('.support-view details button:first-of-type')
        p.evaluate('end()')
        assert p.evaluate('window.stopped')
        assert not p.locator('.support-view article').count()
        assert not errors,errors
        p.close()
    print('Both chat surfaces passed')
    b.close()
