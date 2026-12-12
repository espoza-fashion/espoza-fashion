"""Optional browser checks. Run with python smoke.py from intelligence/."""
import os,shutil
os.chdir("..")
from playwright.sync_api import sync_playwright
import http.server,threading
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:%d/intelligence/'%server.server_port
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page(viewport={'width':360,'height':780})
 p.on('pageerror',lambda e: print('ERROR',e))
 p.on('response',lambda r:print('failure',r.status,r.url[:85]) if r.status>=400 else None)
 p.goto(base)
 p.evaluate('''() => {
   const box=document.querySelector('#messages');
   new MutationObserver(()=>{
    if(box.querySelector('.typing'))window.startDots??=performance.now();
    if(box.querySelector('.phrase'))window.startWords??=performance.now();
    if(box.querySelectorAll('.phrase').length>1)window.moreWords??=performance.now();
    if(box.querySelector('.arrive'))window.firstCard??=performance.now();
    if(box.querySelectorAll('.arrive').length>1)window.nextCard??=performance.now();
   }).observe(box,{childList:true,subtree:true});
 }''')
 p.fill('input','متى انعملت الصفحة؟')
 p.press('input','Enter')
 assert p.locator('.typing i').count()==3
 p.wait_for_function('!document.querySelector("#reset").disabled')
 assert '٢٠١٦' in p.locator('.reply').last.inner_text()
 times=p.evaluate('[startWords-startDots,moreWords-startWords]')
 p.fill("input","مين طور الموقع")
 p.press("input","Enter")
 p.wait_for_function('!document.querySelector("#reset").disabled')
 assert "Yousef Ajra" in p.locator(".reply").last.inner_text()
 for question,expected in [('شو اسمو','Yousef Ajra'),('مين صور الفساتين','المصوّر'),('شو اسمه','المصوّر')]:
  p.fill('input',question)
  p.press('input','Enter')
  p.wait_for_function('!document.querySelector("#reset").disabled')
  assert expected in p.locator('.reply').last.inner_text()
 assert p.evaluate('data===undefined')
 print('delay and word interval',times)
 assert times[0]>=1990 and times[1]>40
 p.fill('input','فستان حتى ٣٠٠')
 p.press('input','Enter')
 p.wait_for_function('!document.querySelector("#reset").disabled')
 print(p.locator('#status').inner_text(),p.locator('.grid article').count())
 assert p.locator('.grid article').count()>0
 if p.locator('.grid article').count()>1:
  assert p.evaluate('nextCard-firstCard')>100
 assert p.evaluate('document.body.scrollWidth<=360')
 print(p.evaluate('data.products.length'))
 for q in ['price of Ilara dress','כמה עולה משלוח','What is the weather?']:
  print(p.evaluate('async q=>(await run(q)).intent',q))
 assert '✨' in p.locator('.reply').last.inner_text()
 p.fill('input','معي ٣٠٠ شامل التوصيل للقدس')
 p.press('input','Enter')
 p.wait_for_function('!document.querySelector("#reset").disabled')
 assert p.locator('.total').count()>0
 p.click('#reset')
 p.fill('input','بدي فستان بين 200 و300 شيكل')
 p.press('input','Enter')
 p.wait_for_function('!document.querySelector("#reset").disabled')
 prices=[float(s.split('₪')[-1]) for s in p.locator('.grid article strong').all_inner_texts()]
 print('prices on cards',prices)
 assert prices and all(200<=v<=300 for v in prices)
 p.goto(base+'report.html')
 p.wait_for_function("document.querySelectorAll('#list article').length===677")
 p.select_option('#level','5')
 assert p.locator('#list article').count()==100
 p.select_option('#level','8')
 p.check('#still')
 assert p.locator('#list article').count()==13
 p.goto(base+'training.html')
 p.wait_for_selector('#approve',timeout=4000)
 p.fill('#q','من المصمم المعتمد');p.fill('#fact','تجربة مؤقتة')
 p.click('#correct')
 assert p.evaluate('active()===null')
 p.on('dialog',lambda d:d.accept())
 p.click('#approve')
 assert p.evaluate('async()=> (await run("من المصمم المعتمد")).intent')=='knowledge'
 p.uncheck('#enabled');p.click('#approve')
 assert p.evaluate('async()=> await run("hi").catch(e=>e.message)')=='disabled'
 p.select_option('#versions','0');p.click('#rollback')
 assert p.evaluate('active().enabled')
 p.set_input_files('#importModel','intelligence/model.json')
 p.wait_for_function('document.querySelectorAll("#models option").length===2')
 p.click('#switchModel')
 p.wait_for_selector('#approve')
 assert p.evaluate('!!saved')
 print('ok')
 b.close()
server.shutdown()
