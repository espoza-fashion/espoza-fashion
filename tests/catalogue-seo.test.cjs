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
