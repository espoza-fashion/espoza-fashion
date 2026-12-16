import { storeOrigin } from "./catalogue.js";

export function onRequestGet() {
  const rules = [
    "User-agent: *",
    "Disallow: /admin/",
    "",
    "User-agent: GPTBot",
    "User-agent: ClaudeBot",
    "User-agent: Google-Extended",
    "User-agent: CCBot",
    "User-agent: Meta-ExternalAgent",
    "Disallow: /",
    "",
    "Sitemap: " + storeOrigin + "/sitemap.xml",
    "",
  ];
  return new Response(rules.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
