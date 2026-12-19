/* Espoza Fashion customer navigation */
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const text = (ar, en, he) => ({ar, en, he})[document.documentElement.lang] || ar;
  const triggers = [$("menuBtn")].filter(Boolean);

  const panel = document.createElement("dialog");
  panel.id = "espozaSidePanel";
  panel.setAttribute("aria-labelledby", "sideMenuTitle");
  panel.innerHTML = `
    <div class="esp-side-shell">
      <div class="esp-side-head">
        <div class="esp-side-brand" dir="ltr">ESPOZA <span>FASHION</span></div>
        <button class="esp-side-close" type="button" autofocus>${storeIcon("close")}</button>
      </div>
      <nav class="esp-side-body" aria-labelledby="sideMenuTitle">
        <h2 id="sideMenuTitle"></h2>
        <div class="esp-side-primary"></div>
        <section class="esp-side-catalog" aria-labelledby="sideCatalogTitle">
          <h3 id="sideCatalogTitle"></h3>
          <div class="esp-side-categories"></div>
        </section>
        <section id="recentProductsSection" hidden aria-labelledby="recentProductsTitle">
          <h3 id="recentProductsTitle"></h3>
          <div id="recentProductsGrid"></div>
        </section>
        <section aria-labelledby="sideServiceTitle">
          <h3 id="sideServiceTitle"></h3>
          <div class="esp-side-services"></div>
        </section>
      </nav>
      <div class="esp-side-footer">
        <span id="sideSettingsTitle"></span>
        <span id="sideLanguageTitle"></span>
        <div class="esp-side-languages" role="group" aria-labelledby="sideLanguageTitle">
          <button type="button" lang="ar" data-language="ar">العربية</button>
          <button type="button" lang="en" data-language="en">English</button>
          <button type="button" lang="he" data-language="he">עברית</button>
        </div>
        <details class="esp-side-currency">
          <summary id="sideCurrencyTitle"></summary>
          <label><input type="radio" name="store-display-currency" value="ILS" checked aria-describedby="sideCurrencyNote">
           <span id="sideCurrencyName"></span> <bdi>₪ ILS</bdi>
          </label>
          <p id="sideCurrencyNote"></p>
        </details>
      </div>
    </div>`;

  const closeButton = panel.querySelector(".esp-side-close");
  const body = panel.querySelector(".esp-side-body");
  let opener;
  let restoreOpener;

  function navigate(action) {
    restoreOpener = false;
    panel.close();
    action();
  }

  function decorate(element, label, icon, description) {
    const copy=document.createElement("span");
    copy.textContent=label;
    if(description){
      const detail=document.createElement("small");
      detail.textContent=description;
      copy.append(detail);
    }
    element.innerHTML=storeIcon(icon);
    element.append(copy);
    return element;
  }

  function actionButton(label, icon, action, options={}) {
    const button=document.createElement("button");
    button.type="button";
    button.className=options.primary?"esp-side-primary-account":"esp-side-service";
    decorate(button,label,icon,options.description);
    if(options.current)button.setAttribute("aria-current","page");
    button.addEventListener("click",()=>navigate(action));
    return button;
  }

  function linkButton(label, icon, url, external=false) {
    const link=document.createElement("a");
    link.className="esp-side-service";
    link.href=url;
    if(external){link.target="_blank";link.rel="noopener noreferrer";}
    decorate(link,label,icon);
    link.addEventListener("click",()=>panel.close());
    return link;
  }

  function renderMenu() {
    renderRecentProducts();
    $("sideMenuTitle").textContent=text("القائمة","Menu","תפריט");
    $("sideCatalogTitle").textContent=text("التسوق","Shop","קניות");
    $("sideServiceTitle").textContent=text("الخدمات","Services","שירותים");
    $("sideSettingsTitle").textContent=text("الإعدادات","Settings","הגדרות");
    $("sideLanguageTitle").textContent=text("اللغة","Language","שפה");
    $("sideCurrencyTitle").textContent=text("العملة · ₪","Currency · ₪","מטבע · ₪");
    $("sideCurrencyName").textContent=text("الشيكل الإسرائيلي","Israeli new shekel","שקל חדש");
    $("sideCurrencyNote").textContent=text("الأسعار والدفع بالشيكل.","Prices and payment are in ILS.","המחירים והתשלום בשקלים.");
    closeButton.setAttribute("aria-label",text("إغلاق القائمة","Close menu","סגירת התפריט"));
    const active=currentCategory;
    const page=document.body.dataset.storeView;
    for(const button of panel.querySelectorAll("[data-language]")){
      button.setAttribute("aria-pressed",String(button.dataset.language===document.documentElement.lang));
    }
    const account=actionButton(text("حسابي","My account","החשבון שלי"),"user",
      ()=>window.openCustomerAccount(opener),{
       primary:true,
       description:customerProfile
        ?text("تم تسجيل الدخول","Signed in","מחוברת")
        :text("دخول أو إنشاء حساب","Sign in or create an account","כניסה או יצירת חשבון"),
      });
    panel.querySelector(".esp-side-primary").replaceChildren(account,
      actionButton(text("إيلارا · مساعدتك الشخصية","Elara · Personal assistant","אלארה · העוזרת האישית"),"sparkle",()=>{
        if(location.hash==="#account")window.goStoreHome({scroll:false});
        window.toggleEspozaAssistant(true);
      },{description:text("اقتراحات للقطع والمقاسات","Find styles and sizes","המלצות על דגמים ומידות")})
    );

    const categoryIcons={"dresses":"dress","sets":"quality","winter-sets":"coat","winter-dresses":"dress","offers":"tag"};
    const category=(label,icon,slug)=>actionButton(label,icon,()=>window.goCategory(slug),{current:page==="collection"&&active===slug});
    const latest=category(text("وصل حديثًا","New arrivals","חדש בחנות"),"sparkle","latest");
    const newBadge=document.createElement("small");
    newBadge.className="esp-side-new";
    newBadge.textContent=text("جديد","NEW","חדש");
    latest.append(newBadge);
    const categories=panel.querySelector(".esp-side-categories");
    categories.replaceChildren(
      actionButton(text("الرئيسية","Home","בית"),"home",()=>window.goStoreHome(),{current:page!=="collection"}),
      category(text("جميع المنتجات","All products","כל המוצרים"),"grid","all-products"),
      latest,
      ...Array.from(window.visibleShopCategories(),([slug,name])=>category(name,categoryIcons[slug]||"grid",slug)),
      actionButton(text("المفضلة","Wishlist","מועדפים"),"heart",()=>window.scrollToWishlist()),
      actionButton(text("حقيبة التسوّق","Shopping bag","סל הקניות"),"bag",()=>window.openCartModal()),
      actionButton(text("ما هو مقاسي؟","What is my size?","מה המידה שלי?"),"measure",()=>window.openWeightGuide()),
    );

    if(!$("homeRestocked").hidden){
      latest.after(actionButton(restockedCopy().title,"measure",()=>{
        window.goStoreHome({scroll:false});
        $("storeRestockedTitle").focus({preventScroll:true});
        window.smoothToSection("homeRestocked");
      }));
    }

    const services=panel.querySelector(".esp-side-services");
    services.replaceChildren(
      actionButton(text("محادثة مع موظف","Talk to staff","שיחה עם נציג"),"chat",()=>window.openSupportPage()),
      actionButton(text("تتبّع طلبي","Track my order","מעקב הזמנה"),"truck",()=>window.openTrackingPage()),
      actionButton(text("آراء عميلاتنا","Customer reviews","ביקורות לקוחות"),"chat",()=>{
        if(document.body.dataset.storeView==="collection")window.goStoreHome({scroll:false});
        window.smoothToSection("publicWishesSection");
      }),
      linkButton(text("سياسات المتجر","Store policies","מדיניות החנות"),"shield",policyUrl()),
      linkButton(text("سياسة الخصوصية","Privacy policy","מדיניות פרטיות"),"shield",policyUrl("privacy")),
      actionButton(text("إعدادات الخصوصية","Privacy preferences","הגדרות פרטיות"),"shield",()=>{
        $("analyticsNotice").hidden=false;
        $("analyticsDecline").focus();
      }),
    );
    const whatsapp=$("whatsappHeader")?.getAttribute("href");
    if(whatsapp&&whatsapp!=="#")services.children[1].after(
      linkButton(text("خدمة العميلات","Customer care","שירות לקוחות"),"support",whatsapp,true));
    if(!$("storeReels").hidden)services.append(actionButton(text("الريلز","Reels","רילס"),"sparkle",()=>{
      if(document.body.dataset.storeView==="collection")window.goStoreHome({scroll:false});
      window.smoothToSection("storeReels");
    }));
    const app=window.espozaApp;
    if(app?.canInstall?.())services.append(actionButton(text("تثبيت التطبيق","Install app","התקנת האפליקציה"),"bag",()=>app.install()));
    if(app?.hasUpdate?.())services.append(actionButton(text("تحديث التطبيق","Update app","עדכון האפליקציה"),"bell",()=>app.openUpdate()));
    if(app?.canManageNotifications?.())services.append(actionButton(text("الإشعارات والتحديثات","Notifications and updates","התראות ועדכונים"),"bell",()=>app.openNotificationSettings()));
  }

  closeButton.addEventListener("click", () => panel.close());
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
  $("recentProductsSection").addEventListener("click", event => {
    if(event.target.closest(".recent-product"))restoreOpener=false;
  }, true);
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
