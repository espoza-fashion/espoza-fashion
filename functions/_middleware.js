import { catalogueConfig, catalogueQuery, escapeMarkup, languages, preferredCopy, storeUrl, uuid } from "./catalogue.js";

function preference(request) {
  const query = new URL(request.url).searchParams;
  const language = query.get("lang");
  return {
    language: languages.includes(language) ? language : "ar",
    productId: query.get("product"),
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
  const { request } = context;
  const url = new URL(request.url);
  const response = await context.next();
  if (request.method !== "GET" || !["/", "/index.html"].includes(url.pathname)
      || !response.ok || !response.headers.get("Content-Type")?.includes("text/html")) return response;

  const { language, productId } = preference(request);
  let product, config;
  if (productId && uuid.test(productId)) {
    try {
      config = await catalogueConfig(context);
      const rows = await catalogueQuery(config, "products", {
        select: "id,name,name_en,name_he,description,description_en,description_he,editorial,price,stock,product_images(image_url,sort_order)",
        id: "eq." + productId, active: "eq.true", limit: "1",
      });
      product = rows[0];
    } catch {
      // Keep the requested product URL when catalogue service is temporarily down.
      product = { id: productId };
    }
  }
  const canonical = storeUrl(url, language, product?.id).href;
  const name = product && preferredCopy(product, "name", language);
  const title = product?.editorial?.searchTitle?.[language] || (name ? name + " · Espoza Fashion" : "Espoza Fashion");
  const description = product?.editorial?.searchDescription?.[language] || (product && preferredCopy(product, "description", language)) || {
    ar: "فساتين وأطقم نسائية من Espoza Fashion",
    en: "Shop women's dresses and coordinated sets at Espoza Fashion.",
    he: "שמלות וסטים לנשים מבית Espoza Fashion",
  }[language];
  const image = (product && shareImage(config, product)) || new URL("/icons/espoza-app-512.png", url).href;
  const links = [...languages, "x-default"].map(locale =>
    `<link rel="alternate" hreflang="${locale}" href="${escapeMarkup(storeUrl(url, locale === "x-default" ? "ar" : locale, product?.id).href)}">`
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
