import webpush from "npm:web-push@3.6.7";
import { Buffer } from "node:buffer";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.0";

const allowedOrigins = new Set([
  "https://espoza-fashion.pages.dev",
  "https://espoza-fashion.github.io",
]);
const responseHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
  "Vary": "Origin",
};
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };
type VapidKey = { kty: string; crv: string; x: string; y: string; d: string };

function parseSubscription(value: unknown): Subscription | null {
  const subscription = value as Partial<Subscription> | null;
  const endpoint = subscription?.endpoint;
  const keys = subscription?.keys;
  if (typeof endpoint !== "string" || endpoint.length > 2048 ||
      typeof keys?.p256dh !== "string" || !/^B[A-Za-z0-9_-]{86}$/.test(keys.p256dh) ||
      typeof keys.auth !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(keys.auth)) return null;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return null;
    const host = url.hostname;
    const supported = host === "fcm.googleapis.com" ||
      host === "updates.push.services.mozilla.com" || host === "web.push.apple.com" ||
      host.endsWith(".push.apple.com") || host.endsWith(".notify.windows.com");
    return supported ? { endpoint, keys } : null;
  } catch {
    return null;
  }
}

async function pushCredentials(): Promise<VapidKey | null> {
  const { data, error } = await db.rpc("espoza_admin_push_get_vapid");
  if (error || !data || data.kty !== "EC" || data.crv !== "P-256" ||
      ![data.x, data.y, data.d].every(value => typeof value === "string" && /^[\w-]{43}$/.test(value))) return null;
  return data;
}

async function deliverPush(subscription: Subscription, payload: object, vapid: VapidKey, ttl: number) {
  let status = 0;
  let providerReason: string | undefined;
  try {
    const publicKey = Buffer.concat([
      Buffer.from([4]), Buffer.from(vapid.x, "base64url"), Buffer.from(vapid.y, "base64url"),
    ]).toString("base64url");
    const details = webpush.generateRequestDetails(subscription, JSON.stringify(payload), {
      vapidDetails: {
        subject: "https://espoza-fashion.pages.dev/",
        publicKey,
        privateKey: vapid.d,
      },
      TTL: ttl,
      urgency: "high",
    });
    const response = await fetch(details.endpoint, {
      method: details.method,
      headers: details.headers as Record<string, string>,
      body: new Uint8Array(details.body),
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) return "sent";
    status = response.status;
    const result = await response.json().catch(() => null);
    if (typeof result?.reason === "string" && /^[\w-]{1,80}$/.test(result.reason)) providerReason = result.reason;
  } catch (error) {
    console.error("Admin push request failed", { name: error instanceof Error ? error.name : typeof error });
  }
  if (status === 404 || status === 410) {
    const { error } = await db.rpc("espoza_admin_push_delete_subscription", { p_endpoint: subscription.endpoint });
    if (!error) return "expired";
  }
  console.error("Admin push delivery failed", { provider: new URL(subscription.endpoint).hostname, status, reason: providerReason });
  return "failed";
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
  } catch { return null; }
}

async function verifyAdmin(request: Request) {
  const header = request.headers.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || decodeJwtPayload(token)?.aal !== "aal2") return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: adminRow, error: adminError } = await db.from("admin_users")
    .select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (adminError || !adminRow) return null;
  return data.user;
}

async function sameSecret(received: string, expected: string) {
  const a = new TextEncoder().encode(received), b = new TextEncoder().encode(expected);
  if (a.length !== b.length || !a.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

const activityPages: Record<string, { label: string; page: string }> = {
  guest_messages: { label: "رسائل الزوّار", page: "inbox" },
  support_messages: { label: "محادثات الدعم", page: "inbox" },
  packing_checks: { label: "تجهيز الطرود", page: "packing" },
  inventory_labels: { label: "رموز المخزون", page: "packing" },
  admin_work: { label: "مركز العمليات", page: "studio" },
  admin_daily_costs: { label: "التكاليف اليومية", page: "reports" },
  stock_waitlist: { label: "قائمة انتظار التوفر", page: "waitlist" },
  admin_users: { label: "صلاحيات الإدارة", page: "settings" },
  orders: { label: "الطلبات", page: "orders" },
  order_checkout_details: { label: "تفاصيل التوصيل", page: "tracking" },
  order_adjustments: { label: "المرتجعات والتبديلات", page: "orders" },
  products: { label: "المنتجات", page: "products" },
  product_images: { label: "صور المنتجات", page: "products" },
  product_sizes: { label: "المقاسات", page: "products" },
  product_colors: { label: "الألوان", page: "products" },
  product_variant_inventory: { label: "المخزون", page: "products" },
  product_categories: { label: "أقسام المنتجات", page: "categories" },
  categories: { label: "الأقسام", page: "categories" },
  product_videos: { label: "فيديوهات المنتجات", page: "videos" },
  store_reels: { label: "الريلز", page: "videos" },
  reel_comments: { label: "إدارة تعليقات الريلز", page: "videos" },
  media_library: { label: "الوسائط", page: "media" },
  sliders: { label: "السلايدر", page: "slider" },
  feedback: { label: "صور آراء الزبائن", page: "feedback" },
  customer_reviews: { label: "التقييمات", page: "feedback" },
  delivery_areas: { label: "التوصيل", page: "delivery" },
  coupons: { label: "العروض والكوبونات", page: "coupons" },
  store_settings: { label: "إعدادات المتجر", page: "settings" },
  site_sections: { label: "محتوى المتجر", page: "content" },
  admin_crm_profiles: { label: "متابعة العميلات", page: "accounts" },
};
const orderIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  const headers = new Headers(responseHeaders);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403);
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

  if (body.action === "subscribe" || body.action === "unsubscribe") {
    const user = await verifyAdmin(request);
    if (!user) return json({ error: "Admin authentication required" }, 401);
    if (body.action === "subscribe") {
      const subscription = parseSubscription(body.subscription);
      if (!subscription) {
        return json({ error: "Invalid subscription" }, 400);
      }
      const { error } = await db.rpc("espoza_admin_push_store_subscription", {
        p_user_id: user.id, p_subscription: subscription,
      });
      if (error) return json({ error: "Could not save push subscription" }, 500);
      return json({ ok: true });
    }
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    if (!endpoint.startsWith("https://") || endpoint.length > 2048) return json({ error: "Invalid endpoint" }, 400);
    const { error } = await db.rpc("espoza_admin_push_delete_user_subscription", {
      p_user_id: user.id, p_endpoint: endpoint,
    });
    if (error) return json({ error: "Could not remove subscription" }, 500);
    return json({ ok: true });
  }

  if (body.action === "test") {
    const user = await verifyAdmin(request);
    if (!user) return json({ error: "Admin authentication required" }, 401);
    const { data: subscriptions, error: subscriptionsError } =
      await db.rpc("espoza_admin_push_list_user_subscriptions", { p_user_id: user.id });
    if (subscriptionsError) return json({ error: "Could not load this device subscription" }, 500);
    const vapid = await pushCredentials();
    if (!vapid) {
      return json({ error: "Push signing key is not configured" }, 503);
    }
    const payload = {
      title: "Espoza Fashion · اختبار الإشعارات",
      body: "إشعارات لوحة الإدارة مفعّلة على هذا الجهاز.",
    };
    if (body.preview !== undefined) {
      const preview = body.preview as { title?: unknown; body?: unknown } | null;
      if (typeof body.endpoint !== "string" || !body.endpoint ||
          typeof preview?.title !== "string" || !preview.title.trim() || preview.title.length > 120 ||
          typeof preview.body !== "string" || !preview.body.trim() || preview.body.length > 240) {
        return json({ error: "Invalid device preview" }, 400);
      }
      payload.title = "اختبار · " + preview.title.trim();
      payload.body = preview.body.trim();
    }
    // Older dashboard versions call the test without a device endpoint.
    const devices = (subscriptions || []).filter((subscription: Subscription) =>
      body.endpoint === undefined || subscription.endpoint === body.endpoint
    );
    if (!devices.length) return json({ error: "فعّل الإشعارات على هذا الجهاز أولاً." }, 404);
    const results = await Promise.all(devices.map(async (device: unknown) => {
      const subscription = parseSubscription(device);
      return subscription ? deliverPush(subscription, payload, vapid, 300) : "failed";
    }));
    const sent = results.filter(result => result === "sent").length;
    if (!sent && results.every(result => result === "expired")) {
      return json({ code: "subscription_expired", error: "انتهى اشتراك هذا الجهاز. فعّل الإشعارات مجدداً." }, 410);
    }
    if (!sent) return json({ error: "لم تقبل خدمة الإشعارات رسالة الاختبار. حاول مرة أخرى." }, 502);
    return json({ ok: true, sent });
  }

  if (body.type !== "new_order" && body.type !== "admin_activity") return json({ error: "Unsupported action" }, 400);
  const received = request.headers.get("X-Espoza-Push-Token") || "";
  const { data: expected, error: tokenError } = await db.rpc("espoza_admin_push_get_dispatch_token");
  if (tokenError || typeof expected !== "string" || !await sameSecret(received, expected)) {
    return json({ error: "Unauthorized" }, 401);
  }

  const orderId = typeof body.order_id === "string" && orderIdPattern.test(body.order_id)
    ? body.order_id : undefined;
  let payload: { title: string; body: string; orderId?: string; page?: string; eventId?: string; kind: string };
  if (body.type === "new_order") {
    if (!orderId) return json({ error: "Invalid order" }, 400);
    const { data: order, error: orderError } = await db.from("orders")
      .select("id").eq("id", orderId).maybeSingle();
    if (orderError || !order) return json({ error: "Order not found" }, 404);
    payload = {
      title: "Espoza Fashion · طلب جديد",
      body: "وصلك طلب جديد. اضغط لعرضه في لوحة الإدارة.",
      orderId: String(order.id),
      kind: "new-order",
    };
  } else {
    const table = body.table;
    if (typeof table !== "string" || !Object.hasOwn(activityPages, table)) {
      return json({ error: "Unknown admin activity" }, 400);
    }
    const { label, page } = activityPages[table];
    payload = {
      title: "Espoza Fashion · " + (body.status_changed === true ? "تغيّرت حالة طلب" : "تحديث في " + label),
      body: "افتح لوحة الإدارة لعرض التفاصيل.",
      orderId,
      page,
      eventId: typeof body.event_id === "string" && orderIdPattern.test(body.event_id)
        ? body.event_id : crypto.randomUUID(),
      kind: "admin-activity",
    };
  }
  const vapid = await pushCredentials();
  if (!vapid) {
    return json({ error: "Push signing key is not configured" }, 503);
  }

  const { data: subscriptions, error: subscriptionsError } = await db.rpc("espoza_admin_push_list_subscriptions");
  if (subscriptionsError) return json({ error: "Could not load subscriptions" }, 500);
  const results = await Promise.all((subscriptions || []).map(async (device: unknown) => {
    const subscription = parseSubscription(device);
    return subscription ? deliverPush(subscription, payload, vapid, 3600) : "failed";
  }));
  const sent = results.filter(result => result === "sent").length;
  const removed = results.filter(result => result === "expired").length;
  const failed = results.length - sent - removed;
  const ok = failed === 0 || sent > 0;
  return json({ ok, sent, removed, failed }, ok ? 200 : 502);
});
