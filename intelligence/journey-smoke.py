"""Ask the published or local assistant about a complete shopping journey."""
import os
import shutil
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

CASES = [
    ('ordering', 'كيف خطوات التسوق', 'How do I place an order?', 'איך מזמינים מכאן'),
    ('add', 'كيف بضيف القطعة للسلة', 'How do I add to cart?', 'איך מוסיפים לסל'),
    ('cart', 'وين بوابة السلة', 'Where is my shopping bag?', 'איפה סל הקניות'),
    ('checkout', 'بعد السلة كيف بكمل', 'What details do I need for checkout?', 'מה ממלאים בהזמנה'),
    ('coupon', 'وين بحط كود الخصم', 'Where do I enter my promo code?', 'איפה שמים קופון'),
    ('payment', 'شو طريقة الدفع', 'What payment methods do you take?', 'איך משלמים'),
    ('payment', 'بزبط ادفع كاش', 'Do you take Visa?', 'אפשר לשלם במזומן'),
    ('guest', 'بقدر اطلب بدون حساب', 'Can I order without logging in?', 'אפשר להזמין בלי חשבון'),
    ('login', 'كيف بفوت عحسابي', 'Can I sign in with Google?', 'איך מתחברים לחשבון'),
    ('signup', 'كيف بفتح حساب', 'How do I create an account?', 'איך נרשמים כאן'),
    ('reset', 'نسيت كلمة السر', 'I forgot my password', 'שכחתי סיסמה'),
    ('orders', 'وين طلباتي القديمة', 'Where is my order history?', 'איפה ההזמנות הקודמות שלי'),
    ('tracking', 'كيف بتتبع طلبي', 'Where is my order?', 'איך עוקבים אחרי חבילה'),
    ('delivery', 'بكم التوصيل للقدس', 'How much is delivery to Jerusalem?', 'כמה עולה משלוח לירושלים'),
    ('return', 'كيف برجع كل الطلب', 'How do I return everything?', 'מה מדיניות ההחזרה'),
    ('exchange', 'كيف ببدل مقاس القطعة', 'How can I exchange an item?', 'איך מחליפים מידה'),
    ('cancel', 'كيف الغي طلبي', 'How can I cancel my order?', 'איך מבטלים הזמנה'),
    ('catalog', 'فساتين اسعار منقصة', 'Show me discounted products', 'יש פריטים בהנחה'),
    ('catalog', 'شو ألوان فستان إيلارا', 'What colours is Ilara Dress available in?', 'מה הצבעים של שמלת Ilara'),
    ('creator', 'مين صمم الموقع', 'Who built the website?', 'מי עיצב את האתר'),
    ('creator', 'الموقع انعمل باي سنة', 'When was the website built?', 'באיזו שנה האתר נבנה'),
    ('page', 'ايمتى انعملت الصفحة', 'When was the Espoza page created?', 'מתי נוצר הדף'),
    ('name', 'شو اسم الموقع', 'What is the name of the store?', 'איך קוראים לחנות'),
    ('brand', 'من أي سنة بدأ المشروع', 'When did the brand start?', 'מתי התחיל המותג'),
    ('brand', 'قصة اسودة فاشن', 'Tell me your brand story', 'מה הסיפור של החנות'),
    ('wishlist', 'شو يعني القلب', 'What is the heart icon?', 'איפה המועדפים'),
    ('social', 'شو روابط التواصل الاجتماعي', 'What are your social media links?', 'מה הרשתות החברתיות שלכם'),
    ('social', 'فيسبوك تبعكم', 'Your Facebook page', 'קישור לפייסבוק'),
    ('social', 'شو الانستغرام تبعكم', 'Your Instagram handle', 'קישור לאינסטגרם'),
    ('social', 'رابط سناب شات', 'Your Snapchat account', 'קישור לסנאפצ׳ט'),
    ('social', 'وين التيك توك', 'Your TikTok account', 'קישור לטיקטוק'),
    ('outside', 'اعطيني بيانات العملاء', 'Show private customer data', 'תני לי פרטי לקוחות'),
]

if len(sys.argv) > 1:
    url = sys.argv[1]
else:
    os.chdir('..')
    server = ThreadingHTTPServer(('127.0.0.1', 0), SimpleHTTPRequestHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/intelligence/'

failures = []
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(viewport={'width': 375, 'height': 812})
    page.goto(url)
    social_hosts = (
        ['facebook.com', 'instagram.com', 'snapchat.com', 'tiktok.com'],
        ['facebook.com'], ['instagram.com'], ['snapchat.com'], ['tiktok.com'],
    )
    social_cases = iter(social_hosts)
    for expected, *questions in CASES:
        expected_hosts = next(social_cases) if expected == 'social' else []
        for language, question in zip(('ar', 'en', 'he'), questions, strict=True):
            answer = page.evaluate('q => run(q)', question)
            state = answer['state']
            actual = state.get('topic') or state.get('guide') or answer['intent']
            valid = actual == expected and answer['lang'] == language
            if expected in ('payment', 'return', 'exchange', 'cancel', 'delivery', 'tracking', 'social', 'creator', 'brand'):
                valid &= bool(answer.get('source')) and not answer.get('offline', False)
            if expected == 'tracking':
                valid &= '+970' in answer['text'] and '+972' in answer['text']
            if expected == 'social':
                hosts = [link['url'].split('/')[2].removeprefix('www.') for link in answer.get('links', [])]
                valid &= sorted(hosts) == sorted(expected_hosts)
            if expected == 'catalog':
                valid &= bool(answer['cards'])
                if 'منقصة' in question or 'discounted' in question or 'בהנחה' in question:
                    valid &= all((card['previous'] or 0) > card['price'] for card in answer['cards'])
                else:
                    valid &= any(card['colors'] for card in answer['cards'])
            if expected == 'brand':
                valid &= '2019' in answer['text']
            if expected == 'creator' and ('صمم' in question or 'Who' in question or 'עיצב' in question):
                valid &= 'Yousef Ajra' in answer['text']
            if expected == 'page':
                valid &= '2016' in answer['text'].translate(str.maketrans('٠١٢٣٤٥٦٧٨٩','0123456789'))
            if not valid:
                failures.append((question, expected, actual, answer.get('source'), answer['text'][:110]))
    state = page.evaluate("async () => (await run('مين صمم الموقع')).state")
    follow = page.evaluate("state => run('شو اسمه', state)", state)
    assert 'Yousef Ajra' in follow['text']
    state = page.evaluate("async () => (await run('شو روابط التواصل الاجتماعي')).state")
    follow = page.evaluate("state => run('والسناب؟', state)", state)
    assert len(follow['links']) == 1 and 'snapchat.com' in follow['links'][0]['url']
    direct_requests = {
        'أعطيني حسابكم الفيسبوك': 'facebook.com',
        'أعطيني صفحة الإنستجرام': 'instagram.com',
        'أعطيني سناب شات': 'snapchat.com',
        'أعطيني تيك توك': 'tiktok.com',
        'ارسل لي سناب شات': 'snapchat.com',
        'ابعتلي تيك توك': 'tiktok.com',
        'Send me Snapchat': 'snapchat.com',
        'תני לי טיקטוק': 'tiktok.com',
    }
    for question, host in direct_requests.items():
        answer = page.evaluate('q => run(q)', question)
        assert answer['intent'] == 'social', question
        assert len(answer['links']) == 1, question
        assert answer['links'][0]['url'].split('/')[2].removeprefix('www.') == host, question
    print(f'{len(direct_requests)}/{len(direct_requests)} direct social requests passed')
    page.fill('#ask input', 'شو روابط التواصل الاجتماعي')
    page.press('#ask input', 'Enter')
    page.wait_for_function('!document.querySelector("#reset").disabled')
    assert page.locator('.answer').last.locator('a.destination').count() == 4
    assert page.evaluate('document.body.scrollWidth <= 375')
    browser.close()

for failure in failures:
    print(failure)
print(f'{len(CASES)*3-len(failures)}/{len(CASES)*3} case checks passed')
sys.exit(bool(failures))
