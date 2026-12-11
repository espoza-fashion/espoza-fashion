const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const source = readFileSync("meta-pixel.js", "utf8");
const pixelId = "28849520931392261";

function run({ legacy, choice, hostname = "espoza-fashion.pages.dev", search = "", dataset = {}, session = new Map(), googleConfig = {} } = {}) {
  const consent = new Map([["espoza_analytics_consent", legacy], ["espoza_meta_pixel_consent", choice]]);
  const scripts = [];
  const listeners = {};
  const window = { addEventListener(name, handler) { listeners[name] = handler; } };
  const storage = store => ({ getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) });
  vm.runInNewContext(source, {
    window, EspozaStoreConfig: {metaPixelId: pixelId, ...googleConfig}, localStorage: storage(consent), sessionStorage: storage(session), URLSearchParams,
    location: { hostname, search, hash: "" },
    document: { currentScript: { dataset }, createElement: () => ({}), head: { append: script => scripts.push(script.src) } },
  });
  return { window, consent, scripts, listeners, pixel: window.EspozaMetaPixel };
}

test("analytics-only consent, denial, previews and auth callbacks do not load Meta", () => {
  for (const input of [
    { legacy: "yes" }, { choice: "no" }, { choice: "yes", hostname: "localhost" },
    { choice: "yes", search: "?code=callback" },
  ]) {
    const { pixel, scripts, window } = run(input);
    pixel.productEvent("AddToCart", "product-1", 45, 2);
    assert.equal(scripts.length, 0);
    assert.equal(window.fbq, undefined);
  }
});

test("grant queues PageView and product events and withdrawal stops later events", () => {
  const { pixel, consent, scripts, window, listeners } = run();
  consent.set("espoza_meta_pixel_consent", "yes");
  pixel.syncConsent();
  pixel.productEvent("AddToCart", "product-1", 45, 2);
  consent.set("espoza_meta_pixel_consent", "no");
  listeners.storage({ key: "espoza_meta_pixel_consent" });
  pixel.productEvent("AddToCart", "product-2", 80);
  assert.equal(scripts.length, 1);
  const events = window.fbq.queue.filter(row => row[0] === "trackSingle");
  assert.equal(events.length, 2);
  assert.equal(events[0][1], pixelId);
  assert.equal(events[0][2], "PageView");
  assert.equal(events[1][2], "AddToCart");
  assert.equal(events[1][3].value, 90);
  assert.equal(events[1][3].currency, "ILS");
  assert.equal(window.fbq.queue.at(-1).join(","), "consent,revoke");
});

test("public product page tracks ViewContent and Purchase is deduplicated without contact fields", () => {
  const session = new Map();
  const { pixel, window } = run({ choice: "yes", dataset: { productId: "product-1", price: "45" }, session });
  const items = [{ product_id: "product-1", qty: 2, price: 45, email: "private@example.test" }];
  pixel.purchase("order-1", 100, items);
  pixel.purchase("order-1", 100, items);
  const purchases = window.fbq.queue.filter(row => row[2] === "Purchase");
  assert.equal(purchases.length, 1);
  assert.equal(window.fbq.queue.some(row => row[2] === "ViewContent"), true);
  assert.equal(purchases[0][3].value, 100);
  assert.equal(JSON.stringify(purchases[0]).includes("private@example.test"), false);
  const reload = run({ choice: "yes", session });
  reload.pixel.purchase("order-1", 100, items);
  assert.equal(reload.window.fbq.queue.some(row => row[2] === "Purchase"), false);
});

test("loads GTM after consent when direct GA4 is absent", () => {
  const { pixel, consent, scripts, window } = run({
    googleConfig: { googleTagManagerId: "GTM-CONTAINER" },
  });
  assert.equal(scripts.length, 0);
  consent.set("espoza_meta_pixel_consent", "yes");
  pixel.checkout([{ dbId: "dress", qty: 1, price: 250 }], 250);
  assert(scripts.includes("https://www.googletagmanager.com/gtm.js?id=GTM-CONTAINER"));
  assert.equal(scripts.some(url => url.includes("/gtag/js")), false);
  const event = window.dataLayer.find(row => row.event === "begin_checkout");
  assert.equal(event.ecommerce.value, 250);
  assert.equal(event.ecommerce.items[0].item_id, "dress");
  consent.set("espoza_meta_pixel_consent", "no");
  pixel.productEvent("AddToCart", "dress", 250);
  assert.equal(window.dataLayer.some(row => row.event === "add_to_cart"), false);
});

test("direct GA4 is preferred over GTM and ecommerce events target the measurement ID", () => {
  const { pixel, consent, scripts, window } = run({
    googleConfig: { googleTagManagerId: "GTM-CONTAINER", ga4MeasurementId: "G-BE0X7MWYG3" },
  });
  assert.equal(scripts.length, 0);
  consent.set("espoza_meta_pixel_consent", "yes");
  pixel.checkout([{ dbId: "dress", qty: 1, price: 250 }], 250);
  assert(scripts.includes("https://www.googletagmanager.com/gtag/js?id=G-BE0X7MWYG3"));
  assert.equal(scripts.some(url => url.includes("/gtm.js")), false);
  const event = window.dataLayer.find(row => row[0] === "event" && row[1] === "begin_checkout");
  assert.equal(event[2].send_to, "G-BE0X7MWYG3");
  assert.equal(event[2].currency, "ILS");
  assert.equal(event[2].items[0].item_id, "dress");
});
