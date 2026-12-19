// Run after editing inline scripts. Keep the trusted hashes in the HTML
// so that offline pages enforce the same policy as online pages.
const {createHash} = require("node:crypto");
const {readFileSync, writeFileSync} = require("node:fs");
const pages = ["index.html", "admin/index.html", "boutique/index.html", "track/index.html", "404.html", "design-preview.html"];
for (const file of pages) {
  const html = readFileSync(file, "utf8");
  const sources = ["'self'"];
  if (html.includes("browser.sentry-cdn.com")) sources.push("https://browser.sentry-cdn.com/11.27.0/bundle.tracing.min.js");
  if (file === "index.html") sources.push("https://accounts.google.com/gsi/", "https://challenges.cloudflare.com", "https://connect.facebook.net");
  for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const code = match[1].replace(/\r\n?/g, "\n");
    if (code.trim()) sources.push("'sha256-" + createHash("sha256").update(code).digest("base64") + "'");
  }
  const policy = [
    "base-uri 'none'", "object-src 'none'", "script-src " + sources.join(" "),
    "script-src-attr 'none'", "worker-src 'self' blob:"
  ];
  if (file === "admin/index.html") policy.push("form-action 'self'", "frame-src 'none'");
  const meta = '<meta http-equiv="Content-Security-Policy" content="' + policy.join("; ") + '">';
  const updated = html.replace(/\n<meta http-equiv="Content-Security-Policy"[^>]*>/i, "")
    .replace(/<meta charset="utf-8">/i, tag => tag + "\n" + meta);
  if (!updated.includes(meta)) throw new Error("Missing charset in " + file);
  if (updated === html) continue;
  if (process.argv.includes("--check")) throw new Error("Refresh CSP with node scripts/content-policy.cjs for " + file);
  writeFileSync(file, updated);
}
