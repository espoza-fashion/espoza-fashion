"""Run with Python Playwright and Chromium: python tests/storefront-layout.py."""

import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://storefront.test"
COPY = {
    "ar": ("rtl", "توفرت المقاسات من جديد", "أضيفي إلى السلة", "اشتري الآن"),
    "en": ("ltr", "Sizes Back in Stock", "Add to bag", "Buy now"),
    "he": ("rtl", "מידות חזרו למלאי", "הוספה לסל", "קנייה עכשיו"),
}


def serve_fixture(route):
    url = urlsplit(route.request.url)
    if url.hostname == "storefront.test":
        path = ROOT / url.path.lstrip("/")
        if path.is_dir():
            path /= "index.html"
        if path.is_file() and path.is_relative_to(ROOT):
            route.fulfill(path=path)
            return
    if url.hostname and url.hostname.endswith(".supabase.co"):
        route.fulfill(json=[], headers={"access-control-allow-origin": "*"})
        return
    route.fulfill(status=404, body="")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for lang, (direction, restocked_label, add_label, buy_label) in COPY.items():
        for width in (320, 390, 1280):
            context = browser.new_context(
                viewport={"width": width, "height": 900}, service_workers="block"
            )
            context.route("**/*", serve_fixture)
            page = context.new_page()
            page.goto(f"{ORIGIN}/?lang={lang}&collection=latest")
            page.wait_for_function("typeof restockedCopy === 'function' && typeof window.openCustomerMenu === 'function'")
            page.evaluate("""() => {
                document.getElementById("espozaSplash").classList.add("hide");
                document.getElementById("analyticsNotice").hidden = true;
                products.push({
                    id: "fixture", name: "Fixture dress", price: 100, available: true,
                    description: "تصميم من إسبوزا.", description_en: "Designed by Espoza.",
                    description_he: "עיצוב של אספוזה.", active: true, source: "supabase", createdAt: "2026-11-15",
                    images: [{url: "/fixture.webp", color: ""}], sizes: ["44"],
                    colors: [], stock: 3, sizeStockBySize: {"44": 3},
                    returnedSizes: ["44"], returnedAt: "2026-11-16"
                });
                renderHomeProductSections();
            }""")
            expect(page.locator("html")).to_have_attribute("dir", direction)
            brand = page.locator("header .brand")
            expect(brand).to_have_text("Espoza fashion")
            brand_box = brand.bounding_box()
            assert abs(brand_box["x"] + brand_box["width"] / 2 - width / 2) < 2
            globe = page.locator(".store-globe-icon").bounding_box()
            menu_mark = page.locator(".store-menu-mark").bounding_box()
            assert abs(globe["y"] + globe["height"] / 2 - menu_mark["y"] - menu_mark["height"] / 2) < 1
            assert page.locator(".store-menu-mark").evaluate("""mark => {
                const middle = getComputedStyle(mark, "::after");
                return middle.left === "0px" && middle.right === "0px";
            }""")
            assert not page.locator("#homeRestocked").is_visible()
            page.locator("#langBtn").click()
            expect(page.locator("#storeLanguageDialog")).to_be_visible()
            page.keyboard.press("Escape")
            page.locator("#menuBtn").click()
            page.get_by_role("button", name=restocked_label, exact=True).click()
            expect(page.locator("#storeRestockedTitle")).to_be_focused()
            expect(page.locator("#storeRestockedTitle")).to_have_text(restocked_label)
            assert page.locator("#homeNewArrivals + #homeRestocked").count() == 1
            expect(page.locator("#homeRestocked .espoza-restock-badge")).to_have_text(restocked_label)
            page.locator("#homeRestocked .luxury-card-details").click()
            expect(page.locator("#detailDescription")).to_contain_text("Espoza")
            add = page.locator("#openOrderBtn")
            buy = page.locator("#buyNowBtn")
            expect(add).to_be_enabled()
            expect(buy).to_be_enabled()
            for action in (add, buy):
                expect(action).to_have_css("border-top-left-radius", "999px")
                expect(action).to_have_css("border-top-right-radius", "999px")
            assert add.evaluate("(button) => button.offsetTop") == buy.evaluate("(button) => button.offsetTop")
            expect(add).to_have_text(add_label)
            expect(buy).to_have_text(buy_label)
            add.click()
            assert page.evaluate("cart.some(item => item.productId === 'fixture' && item.qty === 1)")
            # No order is submitted. Stub delivery readiness and observe checkout entry.
            page.evaluate("""() => {
                window.checkoutEntered = false;
                deliveryList = () => [{}];
                proceedToCheckout = () => { window.checkoutEntered = true; };
            }""")
            buy.click()
            assert page.evaluate("window.checkoutEntered && cart.some(item => item.productId === 'fixture' && item.qty === 2)")
            context.close()
            print(f"Passed {lang} at {width}px")
    browser.close()
