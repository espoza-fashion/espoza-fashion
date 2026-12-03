const { test } = require("node:test");
const assert = require("node:assert/strict");

test("product sitemap uses only public catalogue records and includes all three language links", async t => {
  const { onRequestGet } = await import("../functions/sitemap.xml.js");
  const product = "477ca4d3-3e12-4a1e-a07e-9b7b843b4ec5";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url.pathname, "/rest/v1/products");
    assert.equal(url.searchParams.get("active"), "eq.true");
    assert.equal(url.searchParams.get("select"), "id");
    assert.equal(options.headers.apikey, "public-test-key");
    return Response.json([{ id: product }]);
  });
  const response = await onRequestGet({
    request: new Request("https://shop.example/sitemap.xml?utm_source=facebook"),
    env: { ESPOZA_CATALOGUE_URL: "https://catalogue.example", ESPOZA_CATALOGUE_PUBLISHABLE_KEY: "public-test-key" },
  });
  assert.match(response.headers.get("content-type"), /application\/xml/);
  const sitemap = await response.text();
  for (const language of ["ar", "en", "he"]) {
    assert.ok(sitemap.includes(`<loc>https://shop.example/?product=${product}&amp;lang=${language}</loc>`));
    assert.ok(sitemap.includes(`hreflang="${language}"`));
  }
  assert.doesNotMatch(sitemap, /utm_source|\/admin\//);
});

test("sitemap reports catalogue failure instead of dropping indexed products silently", async () => {
  const { onRequestGet } = await import("../functions/sitemap.xml.js");
  const response = await onRequestGet({ request: new Request("https://shop.example/sitemap.xml"), env: {} });
  assert.equal(response.status, 503);
  assert.ok(response.headers.has("retry-after"));
});

test("robots advertises the current host sitemap and omits the admin path from crawling", async () => {
  const { onRequestGet } = await import("../functions/robots.txt.js");
  const response = onRequestGet({ request: new Request("https://shop.example/robots.txt") });
  assert.match(await response.text(), /Disallow: \/admin\/\nSitemap: https:\/\/shop\.example\/sitemap\.xml/);
});

test("product sharing metadata is rendered before the storefront script runs", async t => {
  const { onRequest } = await import("../functions/_middleware.js");
  const productId = "477ca4d3-3e12-4a1e-a07e-9b7b843b4ec5";
  const recorded = {};
  class Rewriter {
    on(selector, handler) {
      const changes = recorded[selector] = {};
      handler.element({
        setAttribute(key, value) { changes[key] = value; },
        setInnerContent(value) { changes.text = value; },
        after(value) { changes.after = value; },
      });
      return this;
    }
    transform(response) { return response; }
  }
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url.searchParams.get("id"), "eq." + productId);
    assert.equal(url.searchParams.get("active"), "eq.true");
    return Response.json([{
      id: productId, name: "فستان", name_en: "Burgundy dress",
      editorial: { searchDescription: { en: "Tailored burgundy dress." } },
      product_images: [{ image_url: "https://img.example/cover.webp", sort_order: 0 }],
    }]);
  });
  const original = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = Rewriter;
  t.after(() => {
    if (original === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = original;
  });
  const response = await onRequest({
    request: new Request("https://shop.example/?product=" + productId + "&lang=en"),
    env: { ESPOZA_CATALOGUE_URL: "https://catalogue.example", ESPOZA_CATALOGUE_PUBLISHABLE_KEY: "test-key" },
    next: () => new Response("<html></html>", { headers: { "Content-Type": "text/html" } }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(recorded.html, { lang: "en", dir: "ltr" });
  assert.equal(recorded.title.text, "Burgundy dress · Espoza Fashion");
  assert.equal(recorded["#storeMetaDescription, #storeOgDescription"].content, "Tailored burgundy dress.");
  assert.equal(recorded["#storeOgImage"].content, "https://img.example/cover.webp");
  assert.match(recorded["#storeCanonical"].after, /hreflang="he"/);
});

test("Pages uses the deployed public storefront config when catalogue variables are unset", async t => {
  const { onRequestGet } = await import("../functions/sitemap.xml.js");
  const asset = 'window.EspozaStoreConfig=Object.freeze({url:"https://fixture.supabase.co",key:"sb_publishable_test"});';
  const request = new Request("https://preview.example/sitemap.xml");
  t.mock.method(globalThis, "fetch", async (url, { headers }) => {
    assert.equal(url.origin, "https://fixture.supabase.co");
    assert.equal(headers.apikey, "sb_publishable_test");
    return Response.json([]);
  });
  const env = { ASSETS: { fetch: async url => {
    assert.equal(url.href, "https://preview.example/store-config.js");
    return new Response(asset);
  } } };
  assert.equal((await onRequestGet({ request, env })).status, 200);
});
