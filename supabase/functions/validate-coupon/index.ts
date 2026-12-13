import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://espoza-fashion.pages.dev",
  "https://espoza-fashion.github.io",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);
const rateMap = new Map<string, { count: number; resetAt: number }>();

function headersFor(origin: string) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://espoza-fashion.github.io",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function reply(body: unknown, status = 200, origin = "https://espoza-fashion.github.io") {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headersFor(origin), "Content-Type": "application/json; charset=utf-8" },
  });
}

async function verifyTurnstile(token: unknown, action: string, ip: string, origin: string) {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret || typeof token !== "string" || token.length < 10 || token.length > 2048) return false;
  try {
    const form = new FormData();
    form.set("secret", secret);
    form.set("response", token);
    if (ip && ip !== "unknown") form.set("remoteip", ip);
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const result = await response.json();
    return result.success === true &&
      result.hostname === (origin === "https://espoza-fashion.pages.dev"
        ? "espoza-fashion.pages.dev" : "espoza-fashion.github.io") &&
      result.action === action;
  } catch {
    return false;
  }
}

function serviceKeyInfo() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return { key: legacy, legacyJwt: true };
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      const first = Object.values(parsed).find((value) => typeof value === "string" && value.startsWith("sb_secret_"));
      if (typeof first === "string") return { key: first, legacyJwt: false };
    } catch {}
  }
  return null;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return new Response("ok", { headers: headersFor(origin) });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405, origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return reply({ error: "Origin not allowed" }, 403, origin);

  const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const now = Date.now();
  const rate = rateMap.get(ip);
  if (rate && rate.resetAt > now && rate.count >= 30) return reply({ error: "طلبات كثيرة جدًا. حاولي بعد دقيقة." }, 429, origin);
  if (!rate || rate.resetAt <= now) rateMap.set(ip, { count: 1, resetAt: now + 60_000 });
  else rate.count += 1;

  let body: any;
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON" }, 400, origin); }
  if (!(await verifyTurnstile(body?.turnstileToken, "coupon", ip, origin))) return reply({ error: "تعذّر اجتياز التحقق الأمني. حاولي مرة أخرى." }, 403, origin);
  const code = String(body?.code ?? "").trim().toUpperCase().slice(0, 64);
  if (!code) return reply({ coupon: null }, 200, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const service = serviceKeyInfo();
  if (!supabaseUrl || !service) return reply({ error: "خدمة التحقق من الكوبون غير جاهزة." }, 503, origin);

  const url = new URL(`${supabaseUrl}/rest/v1/coupons`);
  url.searchParams.set("select", "id,code,discount_type,discount_value,min_order,min_quantity,first_order_only,starts_at,ends_at,product_ids,category_slugs,active,auto_apply,usage_limit,used_count");
  url.searchParams.set("code", `eq.${code}`);
  url.searchParams.set("active", "eq.true");
  url.searchParams.set("limit", "1");

  try {
    const response = await fetch(url, {
      headers: { apikey: service.key, ...(service.legacyJwt ? { Authorization: `Bearer ${service.key}` } : {}), Accept: "application/json" },
    });
    if (!response.ok) {
      console.error("Coupon lookup failed:", response.status);
      return reply({ error: "تعذّر التحقق من الكوبون." }, 502, origin);
    }
    const rows = await response.json();
    const coupon = Array.isArray(rows) ? rows[0] : null;
    if (!coupon) return reply({ coupon: null }, 200, origin);
    const time = Date.now();
    if ((coupon.starts_at && new Date(coupon.starts_at).getTime() > time) ||
        (coupon.ends_at && new Date(coupon.ends_at).getTime() < time) ||
        (coupon.usage_limit != null && Number(coupon.used_count || 0) >= Number(coupon.usage_limit))) {
      return reply({ coupon: null }, 200, origin);
    }
    return reply({
      coupon: {
        id: coupon.id,
        code: coupon.code,
        discount_type: coupon.discount_type,
        discount_value: coupon.discount_value,
        min_order: coupon.min_order,
        min_quantity: coupon.min_quantity,
        first_order_only: coupon.first_order_only,
        starts_at: coupon.starts_at,
        ends_at: coupon.ends_at,
        product_ids: coupon.product_ids || [],
        category_slugs: coupon.category_slugs || [],
        active: true,
        auto_apply: coupon.auto_apply,
        usage_limit: null,
        used_count: 0,
      },
    }, 200, origin);
  } catch (error) {
    console.error("Coupon validation error:", error);
    return reply({ error: "تعذّر التحقق من الكوبون." }, 502, origin);
  }
});
