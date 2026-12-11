(() => {
  "use strict";

  const pixelId = "28849520931392261";
  const consentKey = "espoza_meta_pixel_consent";
  const purchases = new Set();
  const tag = document.currentScript;
  let granted = false;
  let initialized = false;
  let pageViewSent = false;

  function preference() {
    try {
      return localStorage.getItem(consentKey) ||
        (localStorage.getItem("espoza_analytics_consent") === "no" ? "no" : null);
    } catch {
      return null;
    }
  }

  function initialize() {
    if (!window.fbq) {
      const queue = function (...args) {
        if (queue.callMethod) queue.callMethod(...args);
        else queue.queue.push(args);
      };
      queue.push = queue;
      queue.loaded = true;
      queue.version = "2.0";
      queue.queue = [];
      window.fbq = queue;
      window._fbq = queue;
      const script = document.createElement("script");
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.append(script);
    }
    window.fbq("consent", "grant");
    window.fbq("set", "autoConfig", false, pixelId);
    window.fbq("init", pixelId);
    initialized = true;
  }

  function syncConsent() {
    const query = new URLSearchParams(location.search);
    const authCallback = ["code", "access_token", "refresh_token", "token_hash"].some(key =>
      query.has(key) || new URLSearchParams(location.hash.slice(1)).has(key)
    );
    const allowed = preference() === "yes" && location.hostname === "espoza-fashion.pages.dev" && !authCallback;
    try {
      if (!allowed) {
        if (granted && initialized) window.fbq("consent", "revoke");
        granted = false;
        return false;
      }
      if (!initialized) initialize();
      else if (!granted) window.fbq("consent", "grant");
      granted = true;
      if (!pageViewSent) {
        window.fbq("trackSingle", pixelId, "PageView");
        pageViewSent = true;
      }
      return true;
    } catch {
      return false;
    }
  }

  function track(name, data, options) {
    if (!syncConsent()) return false;
    try {
      if (options) window.fbq("trackSingle", pixelId, name, data, options);
      else window.fbq("trackSingle", pixelId, name, data);
      return true;
    } catch {
      return false;
    }
  }

  function productEvent(name, id, price, quantity = 1) {
    if (!id || !Number.isFinite(price)) return;
    const product = String(id);
    track(name, {
      content_type: "product",
      content_ids: [product],
      contents: [{ id: product, quantity, item_price: price }],
      value: Math.round(price * quantity * 100) / 100,
      currency: "ILS",
    });
  }

  function purchase(orderId, total, items) {
    const eventID = "espoza-order-" + orderId;
    if (purchases.has(eventID) || !Number.isFinite(total)) return;
    try { if (sessionStorage.getItem(eventID)) return; } catch {}
    const contents = items.map(item => ({
      id: item.product_id, quantity: item.qty, item_price: item.price,
    }));
    if (!track("Purchase", {
      content_type: "product",
      content_ids: [...new Set(contents.map(item => item.id))],
      contents,
      value: total,
      currency: "ILS",
    }, { eventID })) return;
    purchases.add(eventID);
    try { sessionStorage.setItem(eventID, "1"); } catch {}
  }

  window.EspozaMetaPixel = Object.freeze({ preference, syncConsent, productEvent, purchase });
  window.addEventListener("storage", event => {
    if (event.key === consentKey || event.key === null) syncConsent();
  });
  if (tag?.dataset.productId) {
    productEvent("ViewContent", tag.dataset.productId, Number(tag.dataset.price));
  } else {
    syncConsent();
  }
})();
