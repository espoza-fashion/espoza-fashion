import {
  alternateMarkup, catalogueConfig, catalogueQuery, escapeMarkup, preferredCopy,
  requestLanguage, socialImage, storeOrigin, storeUrl, unavailableResponse, uuid,
} from "../catalogue.js";

const copy = {
  ar: { shop: "عرض المقاسات والألوان في المتجر", stock: "متوفر", soldOut: "غير متوفر حاليًا", detail: name => "تصفّحي " + name + " من Espoza Fashion واطّلعي على السعر والتوفر.", missing: "المنتج غير موجود" },
  en: { shop: "See sizes and colors in the store", stock: "In stock", soldOut: "Currently out of stock", detail: name => "Explore " + name + " at Espoza Fashion. Check the price and availability.", missing: "Product not found" },
  he: { shop: "לצפייה במידות ובצבעים בחנות", stock: "במלאי", soldOut: "אזל מהמלאי", detail: name => "גלי את " + name + " ב-Espoza Fashion ובדקי מחיר וזמינות.", missing: "המוצר לא נמצא" },
};

function imageUrls(product, env) {
  const path = "/storage/v1/object/public/product-images/";
  return [...(product.product_images || [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .flatMap(row => {
      const source = row.image_url?.trim();
      if (!source) return [];
      try {
        const previousStore = /^https:\/\/espoza-fashion\.github\.io\/espoza-fashion\//i;
        const currentSource = source.replace(previousStore, storeOrigin + "/");
        const url = /^(?:product-images\/|library\/|products\/)/.test(currentSource)
          ? new URL(path + currentSource.replace(/^product-images\//, ""), catalogueConfig(env).url)
          : new URL(currentSource, storeOrigin);
        return url.protocol === "https:" && !url.username && !url.password ? [url.href] : [];
      } catch {
        return [];
      }
    });
}

function productPage(product, variants, language, env, requestUrl) {
  const strings = copy[language];
  const rawName = preferredCopy(product, "name", language);
  const name = language === "he" ? rawName.replace(/^סט\s+/, "חליפת ") : rawName;
  const description = preferredCopy(product, "description", language) || strings.detail(name);
  const title = product.editorial?.searchTitle?.[language] || name + " | Espoza Fashion";
  const summary = String(product.editorial?.searchDescription?.[language] || description).replace(/\s+/g, " ").trim();
  const images = imageUrls(product, env);
  const image = images[0];
  const share = image || socialImage;
  const page = { product: product.id };
  const canonical = storeUrl(language, page).href;
  const shop = new URLSearchParams({ lang: language });
  for (const key of ["utm_source", "utm_campaign"]) {
    const value = requestUrl.searchParams.get(key);
    if (value) shop.set(key, value);
  }
  const shopHref = "/?" + shop + "#product=" + product.id;
  const sizes = product.product_sizes || [];
  const available = (product.stock == null || Number(product.stock) > 0) && (variants.length
    ? variants.some(row => Number(row.stock) > 0 && (!sizes.length || sizes.some(size => size.size === row.size && Number(size.stock ?? 1) > 0)))
    : !sizes.length || sizes.some(row => Number(row.stock ?? 1) > 0));
  const price = Number(product.price);
  const structure = {
    "@context": "https://schema.org", "@type": "Product", name, description, url: canonical,
    ...(images.length ? { image: images } : {}),
    offers: {
      "@type": "Offer", url: canonical, priceCurrency: "ILS", price,
      availability: "https://schema.org/" + (available ? "InStock" : "OutOfStock"),
    },
  };
  const esc = escapeMarkup;
  const dir = language === "en" ? "ltr" : "rtl";
  return `<!doctype html>
<html lang="${language}" dir="${dir}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="base-uri 'none'; object-src 'none'; script-src 'self' https://connect.facebook.net; script-src-attr 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(summary)}">
<link rel="canonical" href="${esc(canonical)}">
${alternateMarkup(page)}
<meta property="og:type" content="product">
<meta property="og:site_name" content="Espoza Fashion">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(summary)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(share)}">
<meta property="og:image:alt" content="${esc(image ? name : "Espoza Fashion")}">
${image ? "" : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(summary)}">
<meta name="twitter:image" content="${esc(share)}">
<link rel="icon" href="/icons/espoza-luxe-emblem.svg" type="image/svg+xml">
<script defer src="/meta-pixel.js?v=1" data-product-id="${esc(product.id)}" data-price="${esc(price)}"></script>
<script type="application/ld+json">${JSON.stringify(structure).replace(/</g, "\\u003c")}</script>
<style>
 body{margin:0;background:#fbf7f2;color:#2c1921;font:16px/1.65 system-ui,sans-serif}
 header,main{max-width:960px;margin:auto;padding:20px}
 header a,.action{color:#641f34;font-weight:700}header a{font-family:Georgia,serif;text-decoration:none}
 main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:28px;align-items:start}
 img{display:block;width:100%;max-height:72vh;object-fit:contain;background:#f3ece4}
 h1{color:#641f34;margin:0;line-height:1.3}p{white-space:pre-line}
 .price{font-size:1.25rem;font-weight:700}.action{display:inline-block;background:#641f34;color:#fff;padding:10px 18px;border-radius:6px}
</style>
<link rel="stylesheet" href="/christmas-theme.css?v=2">
<script defer src="/store-config.js?v=3"></script>
<script defer data-season-page="secondary" src="/seasons.js?v=6"></script>
</head>
<body>
<header><a href="/?lang=${language}" lang="en" dir="ltr">Espoza Fashion</a></header>
<main>
 ${image ? `<img src="${esc(image)}" alt="${esc(name)}">` : ""}
 <section>
  <h1>${esc(name)}</h1>
  <p class="price"><bdi dir="ltr">₪${esc(price)}</bdi></p>
  <p>${available ? strings.stock : strings.soldOut}</p>
  <p>${esc(description)}</p>
  <a class="action" href="${esc(shopHref)}">${strings.shop}</a>
 </section>
</main>
</body>
</html>`;
}

export async function onRequestGet({ request, params, env }) {
  const requestUrl = new URL(request.url);
  const language = requestLanguage(requestUrl);
  const id = params.id;
  const notFound = () => new Response(copy[language].missing, {
    status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
  if (!uuid.test(id)) return notFound();
  try {
    const [product] = await catalogueQuery(env, "products", {
      select: "id,name,name_en,name_he,description,description_en,description_he,editorial,price,stock,product_images(image_url,sort_order),product_sizes(size,stock)",
      id: "eq." + id, active: "eq.true", limit: "1",
    });
    if (!product) return notFound();
    if (!product.name || product.price == null || !Number.isFinite(Number(product.price))) return unavailableResponse();
    const variants = await catalogueQuery(env, "product_variant_inventory", {
      select: "size,stock", product_id: "eq." + product.id,
    });
    return new Response(productPage(product, variants, language, env, requestUrl), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Content-Language": language, "Cache-Control": "public, max-age=300" },
    });
  } catch {
    return unavailableResponse();
  }
}

export async function onRequestHead(context) {
  const response = await onRequestGet(context);
  return new Response(null, response);
}
