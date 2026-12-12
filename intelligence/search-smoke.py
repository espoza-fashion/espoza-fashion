"""Exercise public retrieval with no login, real customer data or order submissions."""
import http.server, os, shutil, threading, json
from pathlib import Path
from playwright.sync_api import sync_playwright
os.chdir('..')
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as w:
    b=w.chromium.launch(executable_path=shutil.which('chromium'))
    p=b.new_page(viewport={'width':360,'height':780})
    p.on('pageerror',lambda err:print('error',err))
    p.goto(base+'/intelligence/')
    requests=[]
    p.on('request',lambda req:requests.append((req.method,req.url)))
    def ask(q):
        a=p.evaluate('q=>run(q)',q)
        print(q,a['intent'],a.get('source'),a.get('evidence','')[:45],a['text'][:70])
        return a
    for q in ['كيف اعرف وين صار طلبي','Where is my order','איך עוקבים אחרי חבילה']:
        a=ask(q)
        assert a.get('source')=='tracking' and '+970' in a['text']
    assert sum(url.endswith('/track/') for method,url in requests)==1
    assert all(method=='GET' and url.startswith(base) for method,url in requests)
    p.route('**/track/',lambda route:route.fulfill(content_type='text/html',body=Path('track/index.html').read_text().replace('+970','+999')))
    p.reload()
    a=ask('تتبع الطلب')
    assert '+999' in a['text'] and '+970' not in a['text']
    p.fill('#ask input','تتبع الطلب')
    p.press('#ask input','Enter')
    p.wait_for_function('!document.querySelector("#reset").disabled')
    assert p.locator('.answer .destination').count()==1 and p.evaluate('document.body.scrollWidth<=360')
    p.route('**/track/',lambda r:r.abort())
    p.reload()
    assert ask('تتبع طلبي').get('offline')
    for q in ['مين عمل الموقع','كيف بفوت عحسابي','forgot my password','איך נרשמים','وين السلة','كيف اغير الكمية','وين بحط الكوبون','شو البيانات المطلوبة للطلب']:
        a=ask(q)
        assert a.get('source')=='store'
    p.evaluate('snapshot=async()=>({products:[],product_sizes:[],product_images:[],product_colors:[],product_variant_inventory:[],store_settings:[],delivery_areas:[],coupons:[]})')
    for q in ['شو سياسة الموقع','شو شروط التبديل','how do I return an item','מה מדיניות החנות']:
        a=ask(q)
        assert a.get('source')=='store'
    # New content exists only in the response body, absent from the model and FAQs.
    updated=Path('index.html').read_text().replace('خلال 24 ساعة','خلال 36 ساعة').replace('policyItems:[','policyItems:[["09","تغليف الهدايا","تغليف تجريبي بلون بنفسجي"],',1)
    p.route(base+'/',lambda r:r.fulfill(content_type='text/html',body=updated))
    p.reload()
    p.evaluate('snapshot=async()=>({products:[],product_sizes:[],product_images:[],product_colors:[],product_variant_inventory:[],store_settings:[],delivery_areas:[],coupons:[]})')
    assert '36' in ask('شو شروط التبديل')['text']
    assert 'بنفسجي' in ask('تغليف الهدايا بالموقع')['text']
    b.close()
server.shutdown()
