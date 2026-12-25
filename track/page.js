(() => {
 "use strict";

 const $ = id => document.getElementById(id);
 const tracking = window.EspozaTracking;
 const config = window.EspozaStoreConfig;
 const supported = ["ar", "en", "he"];
 const languageControl = $("trackPageLanguage");
 const form = $("trackOrderForm");
 const input = $("trackOrderCode");
 const invoiceCode=new URLSearchParams(location.hash.slice(1)).get("code");
 if(invoiceCode&&tracking.validCode(invoiceCode)){
  input.value=invoiceCode;
  history.replaceState(null,"",location.pathname+location.search);
 }
 const submit = $("trackOrderSubmit");
 const result = $("trackOrderResult");
 const message = $("trackOrderMessage");
 let language = new URL(location.href).searchParams.get("lang");
 if (!supported.includes(language)) {
  try { language = localStorage.getItem("espoza_lang"); } catch (_) {}
 }
 if (!supported.includes(language)) language = "ar";

 let shownOrder;
 let messageKey;
 function announce(key) {
  messageKey = key;
  message.textContent = key ? tracking.text(language)[key] : "";
  message.hidden = !key;
 }
 function renderPage() {
  const copy = tracking.text(language);
  const languageCopy = {
   ar: ["اللغة", "العودة للمتجر"],
   en: ["Language", "Back to the store"],
   he: ["שפה", "חזרה לחנות"]
  }[language];
  document.documentElement.lang = language;
  document.documentElement.dir = language === "en" ? "ltr" : "rtl";
  const brand = "Espoza";
  document.title = copy.title + " · " + brand;
  const brandLink = document.querySelector(".track-brand");
  brandLink.textContent = brand;
  brandLink.setAttribute("aria-label", brand);
  languageControl.value = language;
  $("trackLanguageCopy").textContent = languageCopy[0];
  $("trackHomeLink").textContent = languageCopy[1];
  $("trackHomeLink").href = "../?lang=" + language;
  $("trackOrderTitle").textContent = copy.title;
  $("trackOrderLabel").textContent = copy.label;
  $("trackOrderHint").textContent = copy.hint;
  tracking.setPhoneLabels(copy);
  submit.textContent = copy.find;
  announce(messageKey);
  if (shownOrder) tracking.render(result, shownOrder, copy, language);
 }
 languageControl.addEventListener("change", () => {
  language = languageControl.value;
  if (!supported.includes(language)) language = "ar";
  try { localStorage.setItem("espoza_lang", language); } catch (_) {}
  const url = new URL(location.href);
  url.searchParams.set("lang", language);
  history.replaceState(history.state, "", url);
  renderPage();
 });
 let active;
 form.addEventListener("input",()=>{
  active?.abort();
  active=null;
  shownOrder=null;
  result.replaceChildren();
  announce(null);
  submit.disabled=false;
 });
 form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const code = tracking.normalizeCode(input.value);
  const phone = tracking.readPhone();
  shownOrder = null;
  result.replaceChildren();
  if (!tracking.validCode(code)) {
   announce("invalid");
   input.focus();
   return;
  }

  if (!phone) { announce("invalidPhone"); $("trackPhone").focus(); return; }
  submit.disabled = true;
  announce("loading");
  const controller = new AbortController();
  active=controller;
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
   const response = await fetch(config.url + "/rest/v1/rpc/espoza_track_order_verified", {
    method: "POST",
    headers: {"Content-Type": "application/json", apikey: config.key, Authorization: "Bearer " + config.key},
    body: JSON.stringify({p_code: code, p_phone: phone}),
    signal: controller.signal
   });
   if (!response.ok) throw new Error("Tracking request failed");
   const order=await response.json();
   if(active!==controller)return;
   shownOrder=order;
   announce(shownOrder ? null : "missing");
   if (shownOrder) tracking.render(result, shownOrder, tracking.text(language), language);
  } catch (_) {
   if(active===controller)announce("error");
  } finally {
   clearTimeout(timeout);
   if(active===controller){active=null;submit.disabled=false;}
  }
 });
 renderPage();
})();
