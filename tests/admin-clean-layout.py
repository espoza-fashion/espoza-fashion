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
    p=b.new_page(service_workers='block',viewport={'width':375,'height':812})
    p.set_default_timeout(4200)
    p.route("**/*",route)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto("https://fixture.test/admin/index.html")
    p.wait_for_timeout(350)
    p.evaluate("""()=>{
      const session={user:{id:'admin'}};
      adminAuthSession=session;lastAdminActivity=Date.now();requireAdminSession=async()=>session;
      document.getElementById("authGate").classList.add("hidden");document.querySelector(".shell").inert=false;
      window.removals=[];window.clients=[{customer:'56adbb19',last_id:1,guest:true,updated_at:new Date().toISOString()}];
      Object.assign(sb,{
        auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
        channel:()=>({on:()=>({subscribe:()=>{}})}),removeChannel:async()=>{},
        from:()=>({select:()=>({order:()=>({data:[]}),eq:()=>({neq:()=>({data:[]})})})}),
        rpc:async(name,v)=>{
          if(name==='espoza_chat_trash'){
           if(!v.thread_id)return {data:window.trash||[]};
           removals.push(v);
           if(removals.length===1)return {data:false};
           window.trash=v.restore?[]:[[v.thread_id,v.is_guest,v.expected_last]];return {data:true};
          }
          if(v.action==='inbox')return {data:clients};
          if(v.action==='history')return {data:[{id:1,message:'كيف أقدر أتابع طلبي؟',staff:false,created_at:new Date().toISOString()}]};
          return {data:0}
        }
      });
      goPage('dashboard')
      document.getElementById('operationsPeriod').textContent='بيانات تجريبية للمعاينة';
    }""")
    for width in [375,1280,360]:
        p.set_viewport_size({'width':width,'height':812})
        assert p.locator('.admin-hub-group').count()==4
        assert not p.locator('.admin-hub-card:visible').count()
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        p.screenshot(path='/tmp/dashboard-'+str(width)+'.png')
        p.fill('#adminToolSearch','المحادثات')
        assert p.locator('.admin-hub-card:visible').count()==1
        p.fill('#adminToolSearch','')
    p.click("#accountTools summary")
    assert p.is_visible("#logoutBtn") and p.is_visible("#adminLanguageSelect")
    p.keyboard.press("Escape")
    assert not p.is_visible("#logoutBtn")
    p.click('#menuBtn')
    p.click('#nav-group-catalog')
    assert p.is_visible('#navList [data-page=products]')
    p.click('#nav-group-fulfillment')
    assert not p.is_visible('#navList [data-page=products]')
    p.click('#closeAdminMenu')
    p.click('#mobileAdminNav [data-page=inbox]')
    assert not p.is_visible('.support-head > button:nth-of-type(2)')
    p.select_option('#page-inbox > select','56adbb19')
    p.wait_for_selector('.support-feed article')
    p.screenshot(path='/tmp/inbox.png')
    p.click('.support-head > button:nth-of-type(2)')
    p.screenshot(path='/tmp/confirm.png')
    p.click('.erase-dialog button:first-child')
    assert p.evaluate('removals.length')==0
    for attempt in [1,2]:
        p.click('.support-head > button:nth-of-type(2)')
        p.click('.erase-dialog button:last-child')
        assert p.evaluate('removals.length')==attempt
        assert p.is_visible('.support-feed article')==(attempt==1)
    assert p.evaluate('removals[1]')==dict(thread_id='56adbb19',is_guest=True,expected_last=1,restore=False)
    assert not p.is_visible('.support-head > button:nth-of-type(2)')
    p.click('.support-head > button:first-of-type')
    p.select_option('#page-inbox > select','56adbb19')
    p.click('.support-head > button:nth-of-type(2)')
    p.click('.erase-dialog button:last-child')
    assert p.evaluate('removals[2].restore && trash.length===0')
    assert not errors,errors
    print("Navigation, search, cancellation, conflict and removal passed")
    b.close()
