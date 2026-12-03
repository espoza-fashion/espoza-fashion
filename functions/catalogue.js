export const languages = ["ar", "en", "he"];
export const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function escapeMarkup(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

export async function catalogueConfig({ env, request }) {
  if (env.ESPOZA_CATALOGUE_URL && env.ESPOZA_CATALOGUE_PUBLISHABLE_KEY) return env;

  // Pages can use the same public config asset as the storefront when no bindings are set.
  const asset = await env.ASSETS?.fetch(new URL("/store-config.js", request.url));
  if (!asset?.ok) throw new Error("The public catalogue is not configured.");
  const source = await asset.text();
  const url = source.match(/\burl\s*:\s*"(https:\/\/[a-z0-9]+\.supabase\.co)"/)?.[1];
  const key = source.match(/\bkey\s*:\s*"(sb_publishable_[A-Za-z0-9_-]+)"/)?.[1];
  if (!url || !key) throw new Error("The public catalogue config asset is invalid.");
  return { ESPOZA_CATALOGUE_URL: url, ESPOZA_CATALOGUE_PUBLISHABLE_KEY: key };
}

export async function catalogueQuery(env, table, params) {
  if (!env.ESPOZA_CATALOGUE_URL || !env.ESPOZA_CATALOGUE_PUBLISHABLE_KEY) {
    throw new Error("The public catalogue is not configured.");
  }
  const endpoint = new URL("/rest/v1/" + table, env.ESPOZA_CATALOGUE_URL);
  endpoint.search = new URLSearchParams(params).toString();
  const response = await fetch(endpoint, {
    headers: { apikey: env.ESPOZA_CATALOGUE_PUBLISHABLE_KEY, Accept: "application/json" },
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error("The catalogue is unavailable.");
  return await response.json();
}

export function storeUrl(requestUrl, language, product) {
  const url = new URL(requestUrl);
  url.pathname = "/";
  url.search = "";
  url.hash = "";
  if (product) url.searchParams.set("product", product);
  if (language) url.searchParams.set("lang", language);
  return url;
}

export function preferredCopy(product, key, language) {
  const suffix = language === "ar" ? "" : "_" + language;
  return product[key + suffix] || product[key] || "";
}
