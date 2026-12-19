from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import os
root=Path(__file__).resolve().parents[1]
messages=[]
thread="abcd1234-1234-1234-1234-123456789abc"
keys=set()
def route(r):
    u=urlsplit(r.request.url)
    file=(root/u.path.lstrip('/')).resolve()
    if file.is_dir():file=file/'index.html'
    if u.hostname=='fixture.test' and file.is_relative_to(root) and file.is_file():
        r.fulfill(path=file)
    elif u.hostname=='challenges.cloudflare.com':
        r.fulfill(content_type='application/javascript',body="window.turnstile={render:(el,o)=>setTimeout(()=>o.callback('testchallenge'),5),remove:()=>{}}")
    elif u.hostname and u.hostname.endswith('.supabase.co'):
        data=[]
        if 'espoza-support-media' in u.path:
            assert r.request.post_data_json['token']=='testchallenge'
            data={'id':thread}
        if 'espoza_guest_desk' in u.path:
            v=r.request.post_data_json
            assert v['target']==thread and len(v['secret'])==64
            keys.add(v['secret'])
            if v['action']=='state':data={'last_id':len(messages),'customer':thread,'team_seen':0,'customer_seen':0}
            if v['action']=='send':
                messages.append({'id':1,'message':v['message'],'created_at':'2026-12-01','staff':False})
                data={'sent':1}
            if v['action']=='history':data=messages
        r.fulfill(json=data,headers={'access-control-allow-origin':'*'})
    else:r.abort()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    p=b.new_page(service_workers='block',viewport={'width':390,'height':844})
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.route("**/*",route)
    p.goto("https://fixture.test/",wait_until='domcontentloaded')
    p.wait_for_timeout(600)
    assert p.locator("#supportLaunch").is_visible()
    assert not p.locator('#espozaAssistantLauncher').count()
    p.click('#menuBtn')
    p.locator('.esp-side-primary button').last.click()
    assert p.locator('#espozaAssistantPanel').is_visible()
    p.click('.elyra-close')
    p.click('#supportLaunch')
    p.wait_for_url('**/support/**')
    p.wait_for_selector('#desk textarea')
    for w,h in [(390,844),(360,680),(768,960),(1440,900)]:
        p.set_viewport_size({'width':w,'height':h})
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        p.screenshot(path='/tmp/desk'+str(w)+'.png')
    p.locator(".support-welcome button").first.click()
    assert p.input_value("#desk textarea") and not messages
    p.fill('#desk textarea','guest test')
    p.click('#desk button[type=submit]')
    p.wait_for_selector('.support-feed article')
    assert len(messages)==1
    p.reload()
    p.wait_for_selector('.support-feed article')
    assert len(keys)==1
    for language in ['he','en','ar']:
        p.select_option('#language',language)
        p.wait_for_function('(lang)=>document.documentElement.lang===lang',arg=language)
        p.wait_for_selector('.support-feed article')
    assert not errors,errors
    p.click('#back')
    p.wait_for_selector('#supportLaunch')
    print('Store navigation, Elara, guest send, reload, languages and return passed')
    b.close()
