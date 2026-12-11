(() => {
  "use strict";

  const config = globalThis.EspozaStoreConfig || {};
  const pixelId = /^\d+$/.test(config.metaPixelId || "") ? config.metaPixelId : "";
  const ga4Id = /^G-[A-Z0-9]+$/.test(config.ga4MeasurementId || "") ? config.ga4MeasurementId : "";
  const ga4Events = { ViewContent: "view_item", AddToCart: "add_to_cart", InitiateCheckout: "begin_checkout", Purchase: "purchase" };
  let ga4Initialized = false;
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

  function configureGa4(allow) {
    if (!ga4Id) return;
    const status = allow ? "granted" : "denied";
    if (!ga4Initialized && allow) {
      window.dataLayer ||= [];
      window.gtag ||= function () { window.dataLayer.push(arguments); };
      window.gtag("consent", "default", {
        analytics_storage: status, ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
      });
      window.gtag("js", new Date());
      window.gtag("config", ga4Id, { send_page_view: false });
      const script = document.createElement("script");
      script.async = true;
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ga4Id);
      document.head.append(script);
      ga4Initialized = true;
    } else if (ga4Initialized) {
      window.gtag("consent", "update", { analytics_storage: status });
    }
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
        if (granted) configureGa4(false);
        granted = false;
        return false;
      }
      if (pixelId && !initialized) initialize();
      else if (pixelId && !granted) window.fbq("consent", "grant");
      if (!granted) configureGa4(true);
      granted = true;
      if (!pageViewSent) {
        if (pixelId) window.fbq("trackSingle", pixelId, "PageView");
        if (ga4Initialized) window.gtag("event", "page_view", { send_to: ga4Id });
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
      if (pixelId) {
        if (options) window.fbq("trackSingle", pixelId, name, data, options);
        else window.fbq("trackSingle", pixelId, name, data);
      }
      if (ga4Initialized && ga4Events[name]) {
        window.gtag("event", ga4Events[name], {
          send_to: ga4Id, currency: data.currency, value: data.value,
          items: data.contents.map(item => ({ item_id: item.id, quantity: item.quantity, price: item.item_price })),
          ...(name === "Purchase" ? { transaction_id: options.eventID } : {}),
        });
      }
      return !!pixelId || ga4Initialized;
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

  function checkout(items, value) {
    const contents = items.filter(item => item.dbId).map(item => ({
      id: item.dbId, quantity: item.qty, item_price: item.price,
    }));
    if (!contents.length || !Number.isFinite(value)) return;
    track("InitiateCheckout", {
      content_type: "product", content_ids: [...new Set(contents.map(item => item.id))],
      contents, value, currency: "ILS",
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

  window.EspozaMetaPixel = Object.freeze({ preference, syncConsent, productEvent, checkout, purchase });
  window.addEventListener("storage", event => {
    if (event.key === consentKey || event.key === null) syncConsent();
  });
  if (tag?.dataset.productId) {
    productEvent("ViewContent", tag.dataset.productId, Number(tag.dataset.price));
  } else {
    syncConsent();
  }
})();
