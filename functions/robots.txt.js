export function onRequestGet({ request }) {
  const sitemap = new URL("/sitemap.xml", request.url);
  return new Response("User-agent: *\nDisallow: /admin/\nSitemap: " + sitemap.href + "\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
