export const languages = ["ar", "en", "he"];
export const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function escapeMarkup(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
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
