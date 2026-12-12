"""Check the actual CSV download and three shopping conversations on mobile."""
import csv, http.server, os, shutil, tempfile, threading
from collections import Counter
from playwright.sync_api import sync_playwright

os.chdir('..')
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/intelligence/'
with sync_playwright() as w, tempfile.TemporaryDirectory() as tmp:
    b=w.chromium.launch(executable_path=shutil.which('chromium'))
    p=b.new_page(viewport={'width':360,'height':780},reduced_motion='reduce')
    p.goto(base+'policies.html')
    for l in ['ar','en','he']:
        p.select_option('#language',l)
        assert p.locator('#items article').count()==25
        assert p.evaluate('document.body.scrollWidth<=360')
    with p.expect_download() as download:
        p.click('#download')
    target=tmp+'/qa.csv'
    download.value.save_as(target)
    with open(target,encoding='utf-8-sig') as f:
        rows=list(csv.DictReader(f))
    counts=Counter(row['language'] for row in rows)
    assert counts=={'ar':10000,'he':10000,'en':10000}
    assert len({row['question'] for row in rows})==30000 and all(row['answer'] for row in rows)
    print(counts)
    p.goto(base)
    for q,word in [('شو شروط التبديل','24'),('ولو مر يومين','24'),('Do you take Visa','WhatsApp'),('אפשר לבטל אחרי שהמשלוח יצא','וואטסאפ')]:
        p.fill('#ask input',q)
        p.press('#ask input','Enter')
        p.wait_for_function('!document.querySelector("#reset").disabled')
        text=p.locator('.answer').last.inner_text()
        assert word in text,text
        print(q,text[:52])
    assert p.evaluate('data.products.length>0')
    p.route('**/rest/v1/**',lambda r:r.abort())
    p.evaluate('last=0')
    assert p.evaluate("async()=> (await run('شو سياسة الترجيع')).offline")
    assert p.evaluate("async()=>run('فستان').then(()=>false,()=>true)")
    b.close()
server.shutdown()
