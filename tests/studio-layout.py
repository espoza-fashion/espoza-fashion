"""Isolated admin UI checks. No requests can reach live services."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import os
root = Path(__file__).resolve().parents[1]
def route(r):
    u=urlsplit(r.request.url)
    file=(root/u.path.lstrip('/')).resolve()
    if u.hostname=='fixture.test' and file.is_relative_to(root) and file.is_file():
        r.fulfill(path=file)
    else:
        r.abort()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    p=browser.new_page(service_workers='block')
    p.route('**/*',route)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(4000)
    p.goto('https://fixture.test/admin/index.html')
    p.wait_for_timeout(300)
    assert not errors,errors
    p.evaluate("""()=>{
     adminAuthSession={user:{id:'mock'}};
     lastAdminActivity=Date.now();
     requireAdminSession=async()=>adminAuthSession;
     loadOrders=async()=>{};
     sb.from=()=>({select:()=>({order:()=>({range:async()=>({data:[]})})}),insert:row=>({select:()=>({single:async()=>({data:{...row,revision:1,updated_at:new Date().toISOString()}})})})});
     sb.rpc=async()=>({data:{funnel:{visits:0,views:0,carts:0,checkouts:0,orders:0},admins:['mock'],since:'2026-01-01',until:'2026-01-02',delivery:{delivered:1,shipped:2,hours:4},demand:[]}});
     document.getElementById('authGate').classList.add('hidden');
     document.querySelector('.shell').inert=false;
     goPage('studio');
    }""")
    p.wait_for_selector('#studioSection')
    for lang in ['ar','en','he']:
        p.evaluate('(lang)=>setAdminLanguage(lang)',lang)
        for w in [360,390,768,1440]:
            p.set_viewport_size({'width':w,'height':900})
            for section in ['brief','signals','inventory','task','supplier','purchase','content','campaign','template','reply','idea','cod','simulate']:
                p.select_option('#studioSection',section)
                p.wait_for_selector('#studioMain')
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,lang,section)
    p.select_option('#studioSection','simulate')
    for i,v in enumerate(['10.30','4.20','3','1']):
        p.locator('#studioMain input').nth(i).fill(v)
    assert '17.30' in p.inner_text('#studioMain output')
    p.select_option('#studioSection','reply')
    p.fill('#studioEditor [name=title]','<test>')
    p.fill('#studioEditor [name=body]','hello')
    p.evaluate("setAdminLanguage('ar')")
    assert p.input_value('#studioEditor [name=body]')=='hello'
    p.click('#studioEditor button[type=submit]')
    assert p.locator("#studioList [data-row]").count()
    assert '<test>' in p.inner_text('#studioList')
    p.evaluate('Studio.clear()')
    assert not p.inner_text('#page-studio')
    p.evaluate("""()=>{
      const id="a1111111-2222-4444-8888-111111111111";
      products=[{id,name:"Example"}];productSizes=[{product_id:id,size:"M"}];productColors=[{product_id:id,name:"Black"}];
      orders=[{id,status:"confirmed",items:[{product_id:id,name:"Example",qty:1,size:"M",color:"Black"}]}];
      sb.rpc=async()=>({data:{id,product_id:id,size:"M",color:"Black",stock:4,scope:"variant"}});
      window.BarcodeDetector=undefined;
      goPage("packing")
    }""")
    p.set_viewport_size({'width':360,'height':780})
    p.click('#packGenerate')
    p.wait_for_selector('#packLabel img')
    assert p.evaluate('document.querySelector("#packLabel img").naturalWidth>0')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    p.click('#packScan')
    assert 'يدوياً' in p.inner_text('#packFeedback')
    p.select_option('#packOrder',index=1)
    p.fill('#packCode',p.inner_text('#packLabel code'))
    p.click('#packLookup button.primary')
    assert p.is_enabled('#packVerify')
    p.click('#packUndo')
    assert not p.is_enabled('#packVerify')
    assert not errors,errors
    p.evaluate("""()=>{
      window.alertOps=[];
      sb.rpc=async(name,{op})=>{
        alertOps.push(op);
        return {data:op==="list"?{scheduled:true,checked_at:new Date().toISOString(),counts:{attempts:1,accepted:1,failed:0,clicked:1}}:{pass:true,matched:3}}
      };
      goPage('alerts')
    }""")
    assert 'نشط' in p.inner_text('#alertService')
    p.fill('#alertForm [name=title]','Stock')
    p.fill('#alertForm [name=due]','2030-08-21T11:00')
    p.click('#testRule')
    assert p.is_enabled('#saveRule')
    p.select_option('#alertForm [name=rule]','low')
    assert not p.is_enabled('#saveRule')
    p.click('#testRule')
    p.click('#saveRule')
    assert p.evaluate('alertOps')==['list','test','test','save','list']
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert not errors,errors
    print('Admin reminder and condition preview passed')
    print('QR, manual fallback and item count passed')
    print('13 sections × 4 widths × 3 locales, simulation, draft edit and logout passed')
    browser.close()
