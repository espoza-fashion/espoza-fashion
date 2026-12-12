"""Exercise the storefront widget and provider routing without spending provider quota."""
import shutil
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

if len(sys.argv) > 1:
    url = sys.argv[1]
else:
    server = ThreadingHTTPServer(('127.0.0.1', 0), SimpleHTTPRequestHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/?lang=ar'

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
    calls = []
    def provider(route):
        calls.append(route.request.post_data_json['message'])
        route.fulfill(json={'answer': 'اختبار المجيب الاحتياطي', 'mode': 'ai', 'provider': 'gemini'})
    page.route('**/functions/v1/espoza-assistant', provider)
    page.goto(url, wait_until='domcontentloaded')
    page.evaluate("getEspozaTurnstileToken = async () => 'mock-turnstile-token'")
    page.evaluate('toggleEspozaAssistant(true)')
    assert page.locator('#espozaAssistantName').inner_text() == 'مساعد إسبوزا الذكي'

    def ask(question):
        page.evaluate("""async question => {
            document.querySelector('#espozaAssistantInput').value = question;
            document.querySelector('#espozaAssistantForm').requestSubmit();
        }""", question)
        page.wait_for_function('!document.querySelector("#espozaAssistantSend").disabled', timeout=45000)
        return page.locator('#espozaAssistantMessages .assistant').last

    cases = [
        ('مش زابط معي أفوت ع حسابي', 'Google'),
        ('عندي برومو كود باي خانه بحطو؟', 'كود الخصم'),
        ('أعطيني تيك توك', 'TikTok'),
        ('بدي أتطمن وين صار الاوردر؟', 'التتبّع'),
        ('اديش بتطلع علي التوصيلة عالقدس؟', '₪'),
        ('لو وصلني الفستان مخروم كيف برجعو؟', 'عيب'),
        ('مين صمم الموقع؟', 'Yousef Ajra'),
        ('بقدر أكنسل طلبيتي هسا؟', 'قبل'),
        ('احكيلي مين فاز بالمباراة مبارح', 'أختص'),
    ]
    for question, marker in cases:
        bubble = ask(question)
        assert marker in bubble.inner_text(), (question, bubble.inner_text())
    assert not calls, calls
    ask('في سايز ٤٦ من إيلارا ولا خلص؟')
    card = page.locator('.espoza-assistant-product-card').last
    assert 'إيلارا' in card.inner_text() and '46' in card.inner_text()
    assert not calls, calls
    assert 'خصوصيتك' in ask('رقمي 0591234567').inner_text()
    assert '0591234567' not in page.locator('#espozaAssistantMessages').inner_text()
    assert not calls, calls
    unknown = 'بتوفروا تغليف هدايا مخصص بالمحل؟'
    assert 'اختبار المجيب الاحتياطي' in ask(unknown).inner_text()
    assert calls == [unknown], calls
    print(f'{len(cases)+3} storefront widget checks passed')
    browser.close()
