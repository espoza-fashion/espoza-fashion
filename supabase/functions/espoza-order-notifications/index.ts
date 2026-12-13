type Channel = "email" | "telegram";
type Job = {
  id: string;
  channel: Channel;
  lease: string;
  email: string | null;
  tracking_code: string | null;
  language: string;
};

const text = {
  ar: {
    subject: "تأكيد طلب Espoza Fashion",
    intro: "استلمنا طلبك وسنتواصل معك لتأكيد التفاصيل.",
    number: "رقم الطلب",
    code: "رمز التتبع",
  },
  en: {
    subject: "Your Espoza Fashion order",
    intro: "We received your order and will contact you to confirm the details.",
    number: "Order number",
    code: "Tracking code",
  },
  he: {
    subject: "אישור הזמנה של Espoza Fashion",
    intro: "ההזמנה התקבלה וניצור איתך קשר לאישור הפרטים.",
    number: "מספר הזמנה",
    code: "קוד מעקב",
  },
};

async function validDispatchToken(received: string | null, expected: string | undefined) {
  if (!received || !expected || expected.length < 32 || received.length > 256) return false;
  const encoder = new TextEncoder();
  const [left, right] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(received)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const expectedDigest = new Uint8Array(right);
  let mismatch = 0;
  new Uint8Array(left).forEach((byte, index) => { mismatch |= byte ^ expectedDigest[index]; });
  return mismatch === 0;
}

async function rpc<T>(url: string, secret: string, name: string, args: Record<string, unknown>): Promise<T> {
  const response = await fetch(url + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: { apikey: secret, Authorization: "Bearer " + secret, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Notification database operation failed.");
  if (response.status === 204) return undefined as T;
  return await response.json();
}

async function deliver(job: Job, config: {
  bot?: string; chat?: string; mailKey?: string; sender?: string; storefront: string;
}) {
  if (job.channel === "telegram") {
    return await fetch("https://api.telegram.org/bot" + config.bot + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: config.chat,
        text: "Espoza Fashion · طلب جديد\n" + job.id + "\n" + new URL("admin/#order=" + encodeURIComponent(job.id), config.storefront).href,
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(5000),
    });
  }
  if (!job.email || !job.tracking_code) return new Response(null, { status: 400 });
  const language = job.language === "he" || job.language === "en" ? job.language : "ar";
  const copy = text[language];
  const tracking = new URL("track/", config.storefront);
  tracking.searchParams.set("lang", language);
  return await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + config.mailKey,
      "Content-Type": "application/json",
      "Idempotency-Key": "espoza-order/" + job.id,
    },
    body: JSON.stringify({
      from: config.sender,
      to: [job.email],
      subject: copy.subject,
      text: [copy.intro, copy.number + ": " + job.id, copy.code + ": " + job.tracking_code, tracking.href].join("\n"),
    }),
    signal: AbortSignal.timeout(5000),
  });
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  const setting = (name: string) => Deno.env.get(name);
  if (!await validDispatchToken(request.headers.get("X-Espoza-Dispatch-Token"), setting("ESPOZA_NOTIFICATION_DISPATCH_TOKEN"))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = setting("SUPABASE_URL");
  const secret = setting("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !secret) return Response.json({ error: "Notification storage unavailable" }, { status: 503 });

  const config = {
    bot: setting("ESPOZA_TELEGRAM_BOT_TOKEN"),
    chat: setting("ESPOZA_TELEGRAM_CHAT_ID"),
    mailKey: setting("ESPOZA_RESEND_API_KEY"),
    sender: setting("ESPOZA_ORDER_EMAIL_FROM"),
    storefront: setting("ESPOZA_STOREFRONT_URL") || "https://espoza-fashion.pages.dev/",
  };
  const channels: Channel[] = [];
  if (config.bot && /^\d+:[\w-]+$/.test(config.bot) && config.chat && /^-?\d+$/.test(config.chat)) channels.push("telegram");
  if (config.mailKey && config.sender) channels.push("email");
  if (!channels.length) return Response.json({ processed: 0 });

  try {
    const jobs = await rpc<Job[]>(url, secret, "espoza_claim_order_notifications", { p_channels: channels });
    for (const job of jobs) {
      let sent = false;
      let retry = true;
      try {
        const response = await deliver(job, config);
        const receipt = await response.json().catch(() => null);
        sent = response.ok && (job.channel === "telegram"
          ? receipt?.ok === true
          : typeof receipt?.id === "string" && receipt.id.trim().length > 0);
        const status = job.channel === "telegram" && response.ok ? receipt?.error_code : response.status;
        retry = !sent && (status === 408 || status === 429 || status >= 500 ||
          (response.ok && job.channel === "email"));
      } catch { /* A timeout may succeed remotely. Resend's key protects email retries. */ }
      await rpc(url, secret, "espoza_finish_order_notification", {
        p_id: job.id, p_channel: job.channel, p_lease: job.lease, p_sent: sent, p_retry: retry,
      });
    }
    return Response.json({ processed: jobs.length });
  } catch {
    return Response.json({ error: "Notification dispatch could not finish" }, { status: 502 });
  }
});
