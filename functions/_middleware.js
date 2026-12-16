import {
  activeCategories, builtInCollections, categorySlug, collectionCopy,
  homeCopy, requestLanguage, socialImage, storeUrl, unavailableResponse, uuid,
} from "./catalogue.js";

const policyTopics = new Set(["all", "delivery", "payment", "exchange", "returns", "cancellation", "privacy", "other"]);
const sourceDirectories = new Set(["backups", "docs", "supabase", "tests"]);

export async function onRequest(context) {
  const response = await routeRequest(context);
  const secured = new Response(response.body, response);
  secured.headers.set("Strict-Transport-Security", "max-age=31536000");
  if (!secured.headers.get("Content-Type")?.includes("text/html")) return secured;

  secured.headers.set("Content-Security-Policy-Report-Only", "script-src 'self' https://accounts.google.com https://browser.sentry-cdn.com https://cdn.jsdelivr.net https://challenges.cloudflare.com https://connect.facebook.net");
  secured.headers.set("X-Content-Type-Options", "nosniff");
  secured.headers.set("X-Frame-Options", "SAMEORIGIN");
  const policy = "frame-ancestors 'self'; object-src 'none'; base-uri 'self'";
  if (secured.headers.get("Content-Security-Policy") !== policy) {
    secured.headers.append("Content-Security-Policy", policy);
  }
  return secured;
}

async function routeRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  if (sourceDirectories.has(url.pathname.split("/")[1])) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  if (!["GET", "HEAD"].includes(request.method) || !["/", "/index.html"].includes(url.pathname)) {
    return context.next();
  }

  const language = requestLanguage(url);
  const legacyProduct = url.searchParams.get("product");
  if (url.searchParams.has("product") && !url.searchParams.has("policy")) {
    if (!uuid.test(legacyProduct)) return new Response("Product not found.", { status: 404 });
    url.pathname = "/product/" + legacyProduct.toLowerCase();
    url.searchParams.delete("product");
    url.searchParams.delete("collection");
    url.searchParams.set("lang", language);
    return Response.redirect(url.href, 301);
  }

  const policy = policyTopics.has(url.searchParams.get("policy")) ? url.searchParams.get("policy") : null;
  let collection = policy ? null : categorySlug(url.searchParams.get("collection"));
  if (collection === "all") collection = "categories";

  const story = !policy && !collection && url.searchParams.get("story") === "1";
  const storyCopy = {
    ar: {title:"قصة Espoza | Espoza Fashion", description:"تعرّفي على قصة Espoza منذ 2019 وطرق التواصل مع المتجر."},
    en: {title:"The Espoza Story | Espoza Fashion", description:"Read the Espoza story since 2019 and find the store’s contact details."},
    he: {title:"הסיפור של Espoza | Espoza Fashion", description:"הכירי את סיפורה של Espoza מאז 2019 ואת דרכי הקשר עם החנות."},
  };
  let copy = story ? storyCopy[language] : homeCopy[language];
  if (collection) {
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(collection)) return new Response("Collection not found.", { status: 404 });
    try {
      const category = Object.hasOwn(builtInCollections, collection)
        ? null : (await activeCategories(env)).find(row => categorySlug(row.slug) === collection);
      if (!category && !Object.hasOwn(builtInCollections, collection)) return new Response("Collection not found.", { status: 404 });
      copy = collectionCopy(collection, language, category) || copy;
    } catch {
      return unavailableResponse();
    }
  }

  const response = await context.next();
  if (!response.ok || !response.headers.get("Content-Type")?.includes("text/html")) return response;

  const page = { collection, policy, story };
  const canonical = storeUrl(language, page).href;
  const rewriter = new HTMLRewriter()
    .on("html", { element(el) { el.setAttribute("lang", language); el.setAttribute("dir", language === "en" ? "ltr" : "rtl"); } })
    .on("title", { element(el) { el.setInnerContent(copy.title); } })
    .on("#storeMetaDescription, #storeOgDescription, #storeTwitterDescription", { element(el) { el.setAttribute("content", copy.description); } })
    .on("#storeOgTitle, #storeTwitterTitle", { element(el) { el.setAttribute("content", copy.title); } })
    .on("#storeOgImage, #storeTwitterImage", { element(el) { el.setAttribute("content", socialImage); } })
    .on("#storeOgUrl", { element(el) { el.setAttribute("content", canonical); } })
    .on("#storeCanonical", { element(el) { el.setAttribute("href", canonical); } })
    .on("link[data-store-alternate]", { element(el) {
      const locale = el.getAttribute("hreflang");
      el.setAttribute("href", storeUrl(locale === "x-default" ? "ar" : locale, page).href);
    } });
  if (story) rewriter.on("body", { element(el) { el.setAttribute("data-story-view", ""); } });
  if (collection && copy.name) {
    rewriter.on("body", { element(el) { el.setAttribute("data-store-view", "collection"); } });
    rewriter.on("#collectionTitle", { element(el) { el.setInnerContent(copy.name); } });
  }
  return rewriter.transform(response);
}
