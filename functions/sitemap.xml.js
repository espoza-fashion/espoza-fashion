import { catalogueConfig, catalogueQuery, escapeMarkup, languages, storeUrl, uuid } from "./catalogue.js";

function sitemapEntry(request, productId) {
  return languages.map(language => {
    const location = escapeMarkup(storeUrl(request.url, language, productId).href);
    const alternatives = languages.map(locale =>
      `<xhtml:link rel="alternate" hreflang="${locale}" href="${escapeMarkup(storeUrl(request.url, locale, productId).href)}"/>`
    ).join("");
    return `<url><loc>${location}</loc>${alternatives}</url>`;
  }).join("");
}

export async function onRequestGet({ request, env }) {
  try {
    const config = await catalogueConfig({ request, env });
    const entries = [sitemapEntry(request)];
    let cursor;
    for (let page = 0; page < 10; page++) {
      const filters = { select: "id", active: "eq.true", order: "id.asc", limit: "500" };
      if (cursor) filters.id = "gt." + cursor;
      const rows = await catalogueQuery(config, "products", filters);
      for (const row of rows) {
        if (uuid.test(row.id)) entries.push(sitemapEntry(request, row.id));
      }
      if (rows.length < 500) break;
      cursor = rows.at(-1).id;
    }
    return new Response('<?xml version="1.0" encoding="UTF-8"?>' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
      entries.join("") + "</urlset>", {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=1200" },
    });
  } catch {
    return new Response("Catalogue temporarily unavailable.", {
      status: 503, headers: { "Retry-After": "300" },
    });
  }
}
