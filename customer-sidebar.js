/* Espoza Fashion customer navigation */
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const text = (ar, en, he) => ({ar, en, he})[document.documentElement.lang] || ar;
  const triggers = [$("menuBtn"), document.querySelector('[data-store-tab="account"]')].filter(Boolean);

  const panel = document.createElement("dialog");
  panel.id = "espozaSidePanel";
  panel.setAttribute("aria-labelledby", "sideMenuTitle");
  panel.innerHTML = `
    <div class="esp-side-shell">
      <div class="esp-side-head">
        <div class="esp-side-brand" dir="ltr">
          <img src="./icons/espoza-luxe-emblem.svg" width="40" height="40" alt="">
          <div>ESPOZA <span>FASHION</span></div>
        </div>
        <button class="esp-side-close" type="button" autofocus>×</button>
      </div>
      <nav class="esp-side-body" aria-labelledby="sideMenuTitle">
        <h2 id="sideMenuTitle" class="esp-side-sr"></h2>
        <div class="esp-side-primary"></div>
        <div class="esp-side-shortcuts"></div>
        <div class="esp-side-destinations"></div>
        <section class="esp-side-catalog" aria-labelledby="sideCatalogTitle">
          <div class="esp-side-section-top"><h3 id="sideCatalogTitle"></h3><button class="esp-side-all" type="button"></button></div>
          <div class="esp-side-categories"></div>
        </section>
        <section aria-labelledby="sideServiceTitle">
          <h3 id="sideServiceTitle"></h3>
          <div class="esp-side-services"></div>
        </section>
      </nav>
      <div class="esp-side-footer">
        <span id="sideLanguageTitle"></span>
        <div class="esp-side-languages" role="group" aria-labelledby="sideLanguageTitle">
          <button type="button" lang="ar" data-language="ar">العربية</button>
          <button type="button" lang="en" data-language="en">English</button>
          <button type="button" lang="he" data-language="he">עברית</button>
        </div>
      </div>
    </div>`;

  const closeButton = panel.querySelector(".esp-side-close");
  const body = panel.querySelector(".esp-side-body");
  let opener;
  let restoreOpener;
  let touchStart;

  function navigate(action) {
    restoreOpener = false;
    panel.close();
    action();
  }

  function actionButton(className, label, action, description) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    if (description) {
      const detail = document.createElement("small");
      detail.textContent = description;
      button.append(detail);
    }
    button.addEventListener("click", () => navigate(action));
    return button;
  }

  function renderMenu() {
    $("sideMenuTitle").textContent = text("القائمة", "Menu", "תפריט");
    $("sideCatalogTitle").textContent = text("التشكيلة", "Collections", "קולקציות");
    $("sideServiceTitle").textContent = text("خدمة الزبائن", "Customer care", "שירות לקוחות");
    $("sideLanguageTitle").textContent = text("اللغة", "Language", "שפה");
    closeButton.setAttribute("aria-label", text("إغلاق القائمة", "Close menu", "סגירת התפריט"));
    const all = panel.querySelector(".esp-side-all");
    all.textContent = text("كل الأقسام", "All categories", "כל הקטגוריות");
    const active = typeof currentCategory === "undefined" ? "all" : currentCategory;
    all.setAttribute("aria-current", String(active === "all"));
    for (const button of panel.querySelectorAll("[data-language]")) {
      button.setAttribute("aria-pressed", String(button.dataset.language === document.documentElement.lang));
    }
    panel.querySelector(".esp-side-destinations").replaceChildren(
      actionButton("esp-side-destination",text("الرئيسية","Home","בית"),()=>window.goStoreHome()),
      actionButton("esp-side-destination",text("جميع المنتجات","All products","כל המוצרים"),()=>window.goCategory("all-products")),
      actionButton("esp-side-destination",text("وصل حديثًا","New arrivals","חדש בחנות"),()=>window.goCategory("latest")),
      actionButton("esp-side-destination",text("العروض","Offers","מבצעים"),()=>window.goCategory("offers"))
    );

    const account = actionButton(
      "esp-side-primary-account",
      text("حسابي", "My account", "החשבון שלי"),
      () => window.openCustomerAccount()
    );
    const tracking = actionButton(
      "esp-side-primary-track",
      text("تتبّع طلبي", "Track my order", "מעקב אחר ההזמנה"),
      () => window.openTrackingPage(),
      text("عرض آخر تحديث للطلب", "See the latest status", "הצגת עדכון ההזמנה האחרון")
    );
    panel.querySelector(".esp-side-primary").replaceChildren(tracking);
    panel.querySelector(".esp-side-shortcuts").replaceChildren(
      account,
      actionButton("esp-side-shortcut", text("المفضلة", "Wishlist", "מועדפים"), () => window.scrollToWishlist()),
      actionButton("esp-side-shortcut", text("السلة", "Shopping bag", "סל הקניות"), () => window.openCartModal())
    );

    const categories = typeof getShopCategories === "function" ? getShopCategories() : new Map();
    panel.querySelector(".esp-side-categories").replaceChildren(
      ...Array.from(categories).filter(([slug])=>products.some(product=>matchesShopCategory(product,slug))).map(([slug, name]) => {
        const card = actionButton("esp-side-category", name, () => window.goCategory(slug));
        card.dataset.category = slug;
        card.setAttribute("aria-current", String(active === slug));
        const source = getShopCategoryImage(slug);
        if (source) {
          const image = document.createElement("img");
          image.src = source;
          image.alt = "";
          image.loading = "lazy";
          image.decoding = "async";
          image.addEventListener("error", () => image.remove(), {once: true});
          card.prepend(image);
        }
        const label = document.createElement("span");
        label.textContent = name;
        card.lastChild.replaceWith(label);
        return card;
      })
    );

    const services = panel.querySelector(".esp-side-services");
    const service = (name, action) => actionButton("esp-side-service", name, action);
    services.replaceChildren(
      service(text("اختيار المقاس حسب الوزن", "Find a size by weight", "בחירת מידה לפי משקל"), () => window.openWeightGuide()),
      service(text("سياسات المتجر", "Store policies", "מדיניות החנות"), () => window.openModal("policiesModal")),
      service(text("آراء عميلاتنا", "Customer reviews", "ביקורות לקוחות"), () => {
        if(document.body.dataset.storeView==="collection")window.goStoreHome({scroll:false});
        window.smoothToSection("publicWishesSection");
      }),
      service(text("إعدادات الخصوصية", "Privacy settings", "הגדרות פרטיות"), () => {
        $("analyticsNotice").hidden = false;
        $("analyticsDecline").focus();
      })
    );
    const whatsAppUrl = $("whatsappHeader")?.getAttribute("href");
    if (whatsAppUrl && whatsAppUrl !== "#") {
      const link = document.createElement("a");
      link.className = "esp-side-service";
      link.href = whatsAppUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = text("تواصلي معنا عبر واتساب", "Contact us on WhatsApp", "צרי קשר בוואטסאפ");
      link.addEventListener("click", () => panel.close());
      services.append(link);
    }
    const app = window.espozaApp;
    if (app?.canInstall?.()) services.append(service(text("تثبيت التطبيق", "Install app", "התקנת האפליקציה"), () => app.install()));
    if (app?.hasUpdate?.()) services.append(service(text("تحديث التطبيق", "Update app", "עדכון האפליקציה"), () => app.openUpdate()));
    if (app?.canManageNotifications?.()) services.append(service(text("إشعارات التحديث", "Update notifications", "התראות עדכון"), () => app.openNotificationSettings()));
  }

  panel.querySelector(".esp-side-all").addEventListener("click", () => navigate(() => window.goCategory("all")));
  closeButton.addEventListener("click", () => panel.close());
  body.addEventListener("touchstart", event => {
    touchStart = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  body.addEventListener("touchend", event => {
    if (!touchStart) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touchStart.clientX;
    const dy = end.clientY - touchStart.clientY;
    touchStart = null;
    const towardEdge = document.dir === "rtl" ? dx : -dx;
    if (towardEdge > 65 && towardEdge > Math.abs(dy) * 1.5) panel.close();
  }, { passive: true });
  body.addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });
  panel.addEventListener("click", event => {
    if (event.target === panel) panel.close();
    const language = event.target.closest("button[data-language]")?.dataset.language;
    if (language) window.setStoreLanguage(language);
  });
  panel.addEventListener("close", () => {
    if (panel.open) return;
    document.body.classList.remove("esp-side-lock");
    for (const trigger of triggers) trigger.setAttribute("aria-expanded", "false");
    if (restoreOpener) opener?.focus({preventScroll: true});
  });
  window.addEventListener("espoza:languagechange", () => {
    if (panel.open) renderMenu();
  });

  for (const trigger of triggers) {
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", panel.id);
    trigger.setAttribute("aria-expanded", "false");
  }
  document.body.append(panel);
  window.openCustomerMenu = source => {
    if (panel.open) return;
    opener = triggers.includes(source) ? source : document.activeElement;
    restoreOpener = true;
    renderMenu();
    panel.showModal();
    body.scrollTop = 0;
    document.body.classList.add("esp-side-lock");
    opener?.setAttribute("aria-expanded", "true");
  };
})();
