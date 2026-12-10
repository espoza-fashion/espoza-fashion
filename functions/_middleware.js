import { catalogueQuery, escapeMarkup, languages, preferredCopy, storeUrl, uuid } from "./catalogue.js";

const policyTopics = new Set(["all", "delivery", "payment", "exchange", "returns", "cancellation", "privacy", "other"]);

function preference(request) {
  const query = new URL(request.url).searchParams;
  const language = query.get("lang");
  return {
    language: languages.includes(language) ? language : "ar",
    productId: query.has("policy") ? null : query.get("product"),
    policy: policyTopics.has(query.get("policy")) ? query.get("policy") : null,
  };
}

function shareImage(env, product) {
  const image = [...(product.product_images || [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))[0]?.image_url;
  if (!image) return null;
  try {
    const url = /^https:\/\//i.test(image)
      ? new URL(image)
      : new URL("/storage/v1/object/public/product-images/" + image.replace(/^product-images\//, ""), env.ESPOZA_CATALOGUE_URL);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const response = await context.next();
  if (request.method !== "GET" || !["/", "/index.html"].includes(url.pathname)
      || !response.ok || !response.headers.get("Content-Type")?.includes("text/html")) return response;

  const { language, productId, policy } = preference(request);
  const product = productId && uuid.test(productId)
    ? await catalogueQuery(env, "products", {
      select: "id,name,name_en,name_he,description,description_en,description_he,editorial,price,stock,product_images(image_url,sort_order)",
      id: "eq." + productId, active: "eq.true", limit: "1",
    }).then(rows => rows[0]).catch(() => null)
    : null;
  const localizedUrl = locale => {
    const page = storeUrl(url, locale, product?.id);
    if (policy) page.searchParams.set("policy", policy);
    return page.href;
  };
  const canonical = localizedUrl(language);
  const name = product && preferredCopy(product, "name", language);
  const title = product?.editorial?.searchTitle?.[language] || (name ? name + " · Espoza Fashion" : "Espoza Fashion");
  const description = product?.editorial?.searchDescription?.[language] || (product && preferredCopy(product, "description", language)) || {
    ar: "فساتين وأطقم نسائية من Espoza Fashion",
    en: "Shop women's dresses and coordinated sets at Espoza Fashion.",
    he: "שמלות וסטים לנשים מבית Espoza Fashion",
  }[language];
  const image = (product && shareImage(env, product)) || new URL("/icons/espoza-app-512.png", url).href;
  const links = [...languages, "x-default"].map(locale =>
    `<link rel="alternate" hreflang="${locale}" href="${escapeMarkup(localizedUrl(locale === "x-default" ? "ar" : locale))}">`
  ).join("");
  const rewriter = new HTMLRewriter()
    .on("html", { element(el) { el.setAttribute("lang", language); el.setAttribute("dir", language === "en" ? "ltr" : "rtl"); } })
    .on("title", { element(el) { el.setInnerContent(title); } })
    .on("#storeMetaDescription, #storeOgDescription", { element(el) { el.setAttribute("content", description); } })
    .on("#storeOgTitle", { element(el) { el.setAttribute("content", title); } })
    .on("#storeOgImage", { element(el) { el.setAttribute("content", image); } })
    .on("#storeOgUrl", { element(el) { el.setAttribute("content", canonical); } })
    .on("#storeCanonical", { element(el) { el.setAttribute("href", canonical); el.after(links, { html: true }); } });
  return rewriter.transform(response);
}
