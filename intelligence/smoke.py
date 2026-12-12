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
 p.fill('input','فستان حتى ٣٠٠')
 p.press('input','Enter')
 p.wait_for_function('!document.querySelector("#reset").disabled')
 print(p.locator('#status').inner_text(),p.locator('.grid article').count())
 assert p.locator('.grid article').count()>0
 assert p.evaluate('document.body.scrollWidth<=360')
 print(p.evaluate('data.products.length'))
 for q in ['price of Ilara dress','כמה עולה משלוח','What is the weather?']:
  print(p.evaluate('async q=>(await run(q)).intent',q))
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
