const CACHE_NAME = "espoza-admin-shell-v6";

self.addEventListener("install", event => {
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("espoza-admin-shell-") && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Admin is intentionally network-only: never cache authenticated dashboard HTML or data.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request, { cache: "no-store" }));
});

self.addEventListener("push", event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { body: event.data ? event.data.text() : "" };
  }
  const category = payload.kind === "admin-activity" ? "admin-activity" : "order";
  const title = payload.title || "Espoza Fashion · طلب جديد";
  const icon = new URL("icons/admin-emblem.svg", self.registration.scope).href;
  const options = {
    body: payload.body || "وصلك طلب جديد إلى المتجر.",
    icon,
    badge: icon,
    ...(/^images\/hero\/[0-9a-f-]{36}-960\.webp$/i.test(payload.image||"")
      ?{image:new URL("../"+payload.image,self.registration.scope).href}:{}),
    tag: ["espoza", category, payload.eventId || payload.orderId || payload.page || "notice"].join("-"),
    renotify: true,
    data: { receipt:payload.receipt||null, orderId: payload.orderId || null, page: payload.page || null }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event=>{
  event.notification.close();
  const receipt=event.notification.data?.receipt;
  if(typeof receipt==="string"&&/^[0-9a-f-]{36}$/i.test(receipt)){
    event.waitUntil(fetch("https://opqbcfxqtmyebxsafeea.supabase.co/functions/v1/espoza-admin-push",{
      method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",
      headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"click",receipt})
    }).catch(()=>{}));
  }
  event.waitUntil((async()=>{
    const adminUrl=new URL(self.registration.scope);
    const orderId=event.notification.data?.orderId;
    const page=event.notification.data?.page;
    if(typeof orderId==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(orderId)){
      adminUrl.hash=new URLSearchParams({order:orderId}).toString();
    }else if(typeof page==="string"&&/^[a-z]+$/.test(page)){
      adminUrl.hash=new URLSearchParams({page}).toString();
    }
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const existing=windows.find(client=>client.url.startsWith(self.registration.scope));
    if(existing){
      const target=adminUrl.hash?await existing.navigate(adminUrl.href):existing;
      if(target){await target.focus();return;}
    }
    await self.clients.openWindow(adminUrl.href);
  })());
});
