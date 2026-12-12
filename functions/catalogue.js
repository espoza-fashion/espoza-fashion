import "../store-config.js";

export const languages = ["ar", "en", "he"];
export const storeOrigin = "https://espoza-fashion.pages.dev";
export const socialImage = storeOrigin + "/images/share/espoza-home.jpg";
export const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const homeCopy = {
  ar: { title: "Espoza Fashion | فساتين سهرة وأطقم نسائية", description: "تسوّقي فساتين السهرة والمناسبات والأطقم النسائية من Espoza Fashion. تصفّحي التصاميم والمقاسات المتوفرة واختاري إطلالتكِ القادمة." },
  en: { title: "Espoza Fashion | Evening Dresses & Women’s Sets", description: "Shop evening dresses, occasionwear and women’s matching sets at Espoza Fashion. Explore the collection and find your next look." },
  he: { title: "Espoza Fashion | שמלות ערב וחליפות לנשים", description: "גלי שמלות ערב, פריטים לאירועים וחליפות לנשים ב-Espoza Fashion. עייני בקולקציה ובמידות הזמינות ובחרי את הלוק הבא שלך." },
};

export function escapeMarkup(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

export function requestLanguage(url) {
  const language = url.searchParams.get("lang");
  return languages.includes(language) ? language : "ar";
}

export function catalogueConfig(env) {
  const { url, key } = globalThis.EspozaStoreConfig;
  return {
    url: env.ESPOZA_CATALOGUE_URL || url,
    key: env.ESPOZA_CATALOGUE_PUBLISHABLE_KEY || key,
  };
}

export async function catalogueQuery(env, table, params) {
  const config = catalogueConfig(env);
  const endpoint = new URL("/rest/v1/" + table, config.url);
  endpoint.search = new URLSearchParams(params).toString();
  const response = await fetch(endpoint, {
    headers: { apikey: config.key, Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("The catalogue is unavailable.");
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Invalid catalogue response.");
  return rows;
}

export function storeUrl(language, { product, collection, policy, story } = {}) {
  const url = new URL(product ? "/product/" + product : "/", storeOrigin);
  if (collection) url.searchParams.set("collection", collection);
  if (policy) url.searchParams.set("policy", policy);
  if (story) url.searchParams.set("story", "1");
  url.searchParams.set("lang", language);
  return url;
}

export function languageLinks(page) {
  return [...languages, "x-default"].map(locale => ({
    locale, href: storeUrl(locale === "x-default" ? "ar" : locale, page).href,
  }));
}

export function alternateMarkup(page) {
  return languageLinks(page).map(({ locale, href }) =>
    '<link rel="alternate" hreflang="' + locale + '" href="' + escapeMarkup(href) + '">'
  ).join("");
}

export function preferredCopy(product, key, language) {
  const suffix = language === "ar" ? "" : "_" + language;
  return product[key + suffix] || product[key] || "";
}

export function categorySlug(slug) {
  return slug === "winter_sets" ? "winter-sets" : slug;
}

export const builtInCollections = {
  categories: { ar: "أقسام المتجر", en: "Shop categories", he: "קטגוריות החנות" },
  "all-products": { ar: "جميع المنتجات", en: "All products", he: "כל המוצרים" },
  latest: { ar: "وصل حديثًا", en: "New arrivals", he: "חדש בחנות" },
};

export function activeCategories(env) {
  return catalogueQuery(env, "categories", {
    select: "slug,name_ar,name_en,name_he", active: "eq.true", order: "slug.asc",
  });
}

export function collectionCopy(slug, language, category) {
  const correctedArabic = { "winter-sets": "الأطقم الشتوية", offers: "العروض" };
  const name = builtInCollections[slug]?.[language] ||
    (language === "ar" && correctedArabic[slug]) || category?.["name_" + language] || category?.name_ar;
  if (!name) return null;
  const description = {
    ar: "تصفّحي " + name + " في Espoza Fashion واطّلعي على التصاميم والأسعار والمقاسات المتوفرة.",
    en: "Explore " + name + " at Espoza Fashion. Browse the collection, prices and available sizes.",
    he: "גלי את " + name + " ב-Espoza Fashion ועייני בדגמים, במחירים ובמידות הזמינות.",
  }[language];
  return { name, title: name + " | Espoza Fashion", description };
}

export function unavailableResponse() {
  return new Response("Catalogue temporarily unavailable.", {
    status: 503, headers: { "Retry-After": "300", "Cache-Control": "no-store" },
  });
}
