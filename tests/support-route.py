"""In-scope support navigation at the domain root and a nested PWA install."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    for base in ['/','/espoza-fashion/']:
        for mobile in [True,False]:
            page=browser.new_page(viewport={'width':390 if mobile else 1360,'height':840},is_mobile=mobile,has_touch=mobile,service_workers='block')
            page.set_default_timeout(5000)
            failures=[]
            def serve(r):
                u=urlsplit(r.request.url)
                if u.hostname=='fixture.test' and u.path.startswith(base):
                    f=(root/u.path[len(base):]).resolve()
                    if f.is_dir(): f=f/'index.html'
                    if f.is_relative_to(root) and f.is_file():
                        r.fulfill(path=f)
                        return
                if u.hostname and u.hostname.endswith('.supabase.co'):
                    r.fulfill(json=[],headers={'access-control-allow-origin':'*'})
                else:r.abort()
            page.route("**/*",serve)
            page.on('pageerror',lambda exc: failures.append(str(exc)))
            page.add_init_script("""localStorage.setItem("espoza_meta_pixel_consent","no");
                localStorage.setItem("espoza_analytics_consent","no");""")
            if mobile:
                page.add_init_script("""const match=window.matchMedia.bind(window);
                  window.matchMedia=q=>q==='(display-mode: standalone)'?match('all'):match(q);
                  Object.defineProperty(navigator,'standalone',{value:true});""")
            start='https://fixture.test'+base
            page.goto(start,wait_until="domcontentloaded")
            for way in ['#supportLaunch','menu']:
                if way=='menu':
                    page.click('#menuBtn')
                    page.locator('.esp-side-services button').first.click()
                else:page.click(way)
                page.wait_for_url(start+'support/?lang=ar')
                page.wait_for_selector('#desk textarea')
                assert len(page.context.pages)==1
                assert not page.locator('#espozaAssistantWidget').count()
                assert page.evaluate('document.querySelector("link[rel=manifest]").href')==start+'manifest.webmanifest'
                page.locator('.desk-topics button').first.click()
                assert page.input_value('#desk textarea')
                page.click('#back')
                page.wait_for_selector('#supportLaunch')
                assert urlsplit(page.url).path==base
            assert not failures,failures
            page.close()
            print('Passed',base,'standalone simulation' if mobile else 'desktop')
    browser.close()
