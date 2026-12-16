const { test } = require("node:test");
const assert = require("node:assert/strict");

const product = "477ca4d3-3e12-4a1e-a07e-9b7b843b4ec5";
const store = "https://espoza-fashion.pages.dev";
const env = { ESPOZA_CATALOGUE_URL: "https://catalogue.example", ESPOZA_CATALOGUE_PUBLISHABLE_KEY: "public-test-key" };

test("sitemap lists active product and collection pages on the production host", async t => {
  const { onRequestGet } = await import("../functions/sitemap.xml.js");
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url.searchParams.get("active"), "eq.true");
    assert.equal(options.headers.apikey, "public-test-key");
    if (url.pathname.endsWith("/categories")) return Response.json([{ slug: "winter_sets", name_ar: "الأطقم الشتوية" }]);
    assert.equal(url.pathname, "/rest/v1/products");
    assert.equal(url.searchParams.get("select"), "id");
    return Response.json([{ id: product }]);
  });
  const response = await onRequestGet({
    request: new Request("https://branch-preview.example/sitemap.xml?utm_source=facebook"), env,
  });
  assert.match(response.headers.get("content-type"), /application\/xml/);
  const sitemap = await response.text();
  for (const language of ["ar", "en", "he"]) {
    assert.ok(sitemap.includes(`<loc>${store}/product/${product}?lang=${language}</loc>`));
    assert.ok(sitemap.includes(`<loc>${store}/?collection=winter-sets&amp;lang=${language}</loc>`));
  }
  assert.match(sitemap, /hreflang="x-default"/);
  assert.doesNotMatch(sitemap, /branch-preview|utm_source|\/admin\//);
});

test("sitemap returns a retryable response when the catalogue is unavailable", async t => {
  const { onRequestGet } = await import("../functions/sitemap.xml.js");
  t.mock.method(globalThis, "fetch", async () => new Response("", { status: 500 }));
  const response = await onRequestGet({ env: {} });
  assert.equal(response.status, 503);
  assert.ok(response.headers.has("retry-after"));
});

test("robots advertises the production sitemap", async () => {
  const { onRequestGet } = await import("../functions/robots.txt.js");
  const rules = await onRequestGet().text();
  assert.equal(rules.split("\n\n")[0], "User-agent: *\nDisallow: /admin/");
  assert.match(rules, /User-agent: GPTBot\n[^]*User-agent: Google-Extended\n[^]*Disallow: \/\n\n/);
  assert.ok(rules.includes("Sitemap: " + store + "/sitemap.xml\n"));
});

test("repository-only directories do not serve their static files", async () => {
  const { onRequest } = await import("../functions/_middleware.js");
  const routes = require("../_routes.json");
  for (const directory of ["backups", "docs", "supabase", "tests"]) {
    assert.ok(routes.include.includes("/" + directory));
    assert.ok(routes.include.includes("/" + directory + "/*"));
    for (const suffix of ["", "/example.txt"]) {
      const response = await onRequest({
        request: new Request(store + "/" + directory + suffix),
        next: () => assert.fail("Repository files must not reach the assets handler"),
      });
      assert.equal(response.status, 404);
      assert.equal(response.headers.get("Cache-Control"), "no-store");
    }
  }
});

test("legacy links redirect without losing language or attribution", async () => {
  const { onRequest } = await import("../functions/_middleware.js");
  const response = await onRequest({
    request: new Request(store + "/?product=" + product + "&lang=en&utm_source=facebook"), env,
    next: () => { throw new Error("Should not read index.html"); },
  });
  assert.equal(response.status, 301);
  assert.equal(response.headers.get("Location"), store + "/product/" + product + "?lang=en&utm_source=facebook");
});

test("collection metadata uses the localized live category name", async t => {
  const { onRequest } = await import("../functions/_middleware.js");
  const recorded = {};
  class Rewriter {
    on(selector, handler) {
      const changes = recorded[selector] = {};
      handler.element({
        getAttribute() { return "he"; },
        setAttribute(key, value) { changes[key] = value; },
        setInnerContent(value) { changes.text = value; },
      });
      return this;
    }
    transform(response) { return response; }
  }
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url.pathname, "/rest/v1/categories");
    return Response.json([{ slug: "dresses", name_ar: "فساتين", name_en: "Evening dresses" }]);
  });
  const original = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = Rewriter;
  t.after(() => { if (original) globalThis.HTMLRewriter = original; else delete globalThis.HTMLRewriter; });
  const response = await onRequest({
    request: new Request(store + "/?collection=dresses&lang=en"), env,
    next: () => new Response("<html></html>", { headers: { "Content-Type": "text/html" } }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(recorded.html, { lang: "en", dir: "ltr" });
  assert.equal(recorded.title.text, "Evening dresses | Espoza Fashion");
  assert.match(recorded["#storeMetaDescription, #storeOgDescription, #storeTwitterDescription"].content, /Evening dresses/);
  assert.equal(recorded["#storeCanonical"].href, store + "/?collection=dresses&lang=en");
  assert.equal(recorded["link[data-store-alternate]"].href, store + "/?collection=dresses&lang=he");
});

test("product HTML is visible without JS and carries matching social and Product data", async t => {
  const { onRequestGet } = await import("../functions/product/[id].js");
  t.mock.method(globalThis, "fetch", async url => {
    if (url.pathname.endsWith("/product_variant_inventory")) return Response.json([{ stock: 0 }]);
    assert.equal(url.searchParams.get("id"), "eq." + product);
    assert.equal(url.searchParams.get("active"), "eq.true");
    return Response.json([{
      id: product, name: "فستان", name_en: "Burgundy dress", price: "270", stock: 6,
      description_en: "Tailored dress. </script><div>Plain text</div>",
      editorial: { searchDescription: { en: "Share description." } },
      product_images: [{ image_url: "https://img.example/cover.webp", sort_order: 0 }],
    }]);
  });
  const response = await onRequestGet({ request: new Request(store + "/product/" + product + "?lang=en"), env, params: { id: product } });
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<h1>Burgundy dress<\/h1>/);
  assert.match(html, /₪270/);
  assert.match(html, /Currently out of stock/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /property="og:image" content="https:\/\/img\.example\/cover\.webp"/);
  assert.match(html, /href="\/\?lang=en#product=/);
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1]);
  assert.equal(data.description, "Tailored dress. </script><div>Plain text</div>");
  assert.equal(data.offers.priceCurrency, "ILS");
  assert.equal(data.offers.price, 270);
  assert.equal(data.offers.availability, "https://schema.org/OutOfStock");
  assert.equal(data.offers.url, store + "/product/" + product + "?lang=en");
});

test("product routes distinguish missing products from backend failure", async t => {
  const { onRequestGet } = await import("../functions/product/[id].js");
  const input = { request: new Request(store + "/product/" + product), env, params: { id: product } };
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json([]));
  assert.equal((await onRequestGet(input)).status, 404);
  fetch.mock.mockImplementation(async () => new Response("", { status: 500 }));
  assert.equal((await onRequestGet(input)).status, 503);
});

test("static pages and dynamic product HTML share browser protections without losing cache rules", async () => {
  const { onRequest } = await import("../functions/_middleware.js");
  const rules = require("node:fs").readFileSync(require("node:path").join(__dirname, "../_headers"), "utf8").split("\n\n")[0];
  const response = await onRequest({
    request: new Request(store + "/product/" + product), env,
    next: () => new Response("product", {headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300",
      "Content-Security-Policy": "form-action 'self'",
    }}),
  });
  assert.equal(await response.text(), "product");
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=300");
  assert.ok(response.headers.get("Content-Security-Policy").includes("form-action 'self'"));
  for (const [name, value] of Object.entries({
    "X-Frame-Options": "SAMEORIGIN", "X-Content-Type-Options": "nosniff",
    "Strict-Transport-Security": "max-age=31536000",
    "Content-Security-Policy-Report-Only": "script-src 'self' https://accounts.google.com https://browser.sentry-cdn.com https://cdn.jsdelivr.net https://challenges.cloudflare.com https://connect.facebook.net",
    "Content-Security-Policy": "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
  })) {
    assert.ok(rules.includes(name + ": " + value));
    assert.ok(response.headers.get(name).includes(value));
  }
});

test("product HEAD matches GET metadata and omits the body", async t => {
  const { onRequestGet, onRequestHead } = await import("../functions/product/[id].js");
  t.mock.method(globalThis, "fetch", async url => Response.json(url.pathname.endsWith("/products")
    ? [{id:product, name:"Dress", price:100, stock:1}] : []));
  const input = {env, params:{id:product}, request:new Request(store + "/product/" + product)};
  const get = await onRequestGet(input);
  const head = await onRequestHead({...input,request:new Request(input.request,{method:"HEAD"})});
  assert.equal(get.status,200);
  assert.equal(head.status,get.status);
  assert.deepEqual([...head.headers],[...get.headers]);
  assert.equal(head.body,null);
  assert.equal((await onRequestHead({...input,params:{id:"missing"}})).status,404);
});
