import { storeOrigin } from "./catalogue.js";

export function onRequestGet() {
  return new Response("User-agent: *\nDisallow: /admin/\nSitemap: " + storeOrigin + "/sitemap.xml\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
