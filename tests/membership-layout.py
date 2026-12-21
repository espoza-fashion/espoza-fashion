"""Local-only Playwright regression checks for the profile editor and account layout."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def fixture(route):
    url = urlsplit(route.request.url)
    path = (ROOT / url.path.lstrip("/")).resolve()
    if path.is_dir():
        path /= "index.html"
    if url.hostname == "store.test" and path.is_relative_to(ROOT) and path.is_file():
        route.fulfill(path=path)
    elif url.hostname and url.hostname.endswith(".supabase.co"):
        route.fulfill(json=[], headers={"access-control-allow-origin": "*"})
    else:
        route.abort()


def check_layout(page, selector):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator(selector).evaluate("""section=>{
        const rects=Array.from(section.children,x=>x.getBoundingClientRect()).filter(r=>r.width);
        return rects.every((r,i)=> r.left>=0 && r.right<=innerWidth+1 && (!i||r.top>=rects[i-1].bottom-1))
    }"""), selector


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"))
    for lang in ("ar", "en", "he"):
        page = browser.new_page(service_workers="block", reduced_motion="reduce")
        page.route("**/*", fixture)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(5000)
        page.goto(f"https://store.test/?lang={lang}#account")
        page.wait_for_function("typeof memberSync==='function'")
        page.evaluate("""()=>{
          document.querySelector('#espozaSplash').classList.add('hide');
          customerProfile={user_id:'test',name:'Sara',id:'abc'};
          memberSync(customerProfile);
          document.querySelector('#customerAccountLoggedOut').classList.add('hidden');
          document.querySelector('#customerAccountLoggedIn').classList.remove('hidden');
          document.querySelector('#customerAccountEmail').textContent='long.customer.address@example.test';
          window.writes=[];
          getCustomerSupabase=()=>({from:table=>({
            update(values){this.values=values; return this},
            select(){return this},eq(){return this},
            single(){writes.push([table,this.values]);return {data:this.values}},
            order(){return {data:[{body:'Test report',resolved:false}]}}
          })});
        }""")
        find = page.locator
        for width in (320, 390, 430, 1280):
            page.set_viewport_size({"width": width, "height": 790})
            find('#memberNav [data-mode=edit]').click()
            expect(find("#photoFile")).to_be_hidden()
            expect(find("#handle")).to_be_visible()
            check_layout(page, "#memberEdit")
            find("#handle").fill("sara.new")
            with page.expect_file_chooser() as chooser:
                find("#editPortrait").click()
            chooser.value.set_files(ROOT / "icons/espoza-app-192.png")
            expect(find("#photoCrop")).to_be_visible()
            check_layout(page, "#photoEditor")
            find("#photoZoom").fill("1.6")
            find("#photoCrop").press("ArrowLeft")
            find("#photoCancel").click()
            assert page.evaluate("writes.length===0")
            expect(find("#handle")).to_have_value("sara.new")
            find('#memberNav [data-mode=help]').click()
            expect(find("#reportHistory")).to_contain_text("Test report")
            check_layout(page, "#memberHelp")
            find('#memberNav [data-mode=track]').click()
            expect(find("#customerAccountTracking")).to_be_visible()
            find('#memberNav [data-mode=bills]').click()
            expect(find("#customerAccountTracking")).to_be_hidden()
        find('#memberNav [data-mode=edit]').click()
        with page.expect_file_chooser() as chooser:
            find("#photoLabel").click()
        chooser.value.set_files(ROOT / "icons/espoza-app-192.png")
        find("#photoSave").click()
        expect(find("#portrait img")).to_be_visible()
        expect(find("#handle")).to_have_value("sara.new")
        assert page.evaluate("""()=>{
          const [table,values]=writes[0];
          return table==='customers'&&values.portrait.startsWith('data:image/jpeg;base64,')&&
            values.portrait.length<=65000&&!('username' in values)
        }""")
        find("#editPortrait").click()
        with page.expect_file_chooser() as chooser:
            find("#photoChoose").click()
        chooser.value.set_files(ROOT / "icons/espoza-app-192.png")
        expect(find("#photoCrop")).to_be_visible()
        page.keyboard.press("Escape")
        expect(find("#photoEditor")).to_be_hidden()
        find("#editPortrait").click()
        page.once("dialog", lambda d: d.accept())
        find("#removePhoto").click()
        expect(find("#portrait img")).to_have_count(0)
        assert page.evaluate("writes.length===2 && writes[1][1].portrait===null")
        find("#memberNav > button").first.click()
        expect(find("#customerAccountPage")).to_be_hidden()
        expect(find("#storeMain")).to_be_visible()
        page.evaluate("openCartModal()")
        expect(find("#analyticsNotice")).to_be_hidden()
        expect(find("#cartHeading")).to_be_visible()
        assert not errors, errors
        print(f"Passed {lang} at 320, 390, 430 and 1280px")
        page.close()
    browser.close()
