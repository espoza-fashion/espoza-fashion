import {
  activeCategories, builtInCollections, catalogueQuery, categorySlug, escapeMarkup,
  languageLinks, languages, storeUrl, unavailableResponse, uuid,
} from "./catalogue.js";

function sitemapEntry(page) {
  const alternatives = languageLinks(page).map(({ locale, href }) =>
    '<xhtml:link rel="alternate" hreflang="' + locale + '" href="' + escapeMarkup(href) + '"/>'
  ).join("");
  return languages.map(language =>
    "<url><loc>" + escapeMarkup(storeUrl(language, page).href) + "</loc>" + alternatives + "</url>"
  ).join("");
}

export async function onRequestGet({ env }) {
  try {
    const categories = await activeCategories(env);
    const collections = new Set(Object.keys(builtInCollections));
    for (const row of categories) {
      if (/^[a-z0-9][a-z0-9_-]{0,63}$/.test(row.slug)) collections.add(categorySlug(row.slug));
    }
    const pages = [{}, ...Array.from(collections, collection => ({ collection }))];
    let cursor;
    for (;;) {
      const filters = { select: "id", active: "eq.true", order: "id.asc", limit: "500" };
      if (cursor) filters.id = "gt." + cursor;
      const rows = await catalogueQuery(env, "products", filters);
      if (!rows.length) break;
      for (const row of rows) {
        if (uuid.test(row.id)) pages.push({ product: row.id });
      }
      if (pages.length * languages.length > 50000) return unavailableResponse();
      if (rows.length < 500) break;
      const next = rows.at(-1).id;
      if (!uuid.test(next) || next === cursor) return unavailableResponse();
      cursor = next;
    }

    return new Response('<?xml version="1.0" encoding="UTF-8"?>' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
      pages.map(sitemapEntry).join("") + "</urlset>", {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=1200" },
    });
  } catch {
    return unavailableResponse();
  }
}
