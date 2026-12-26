/* Espoza Fashion customer navigation. All actions belong to the existing storefront. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const trigger = $("menuBtn");
  if (!trigger || $("espozaSidePanel")) return;
  const strings = {
    menu:["القائمة","Menu","תפריט"],
    close:["إغلاق القائمة","Close menu","סגירת התפריט"],
    welcome:["أهلاً بكِ","Welcome","שלום"],
    guest:["أهلاً بكِ في إسبوزا","Welcome to Espoza","ברוכה הבאה לאספוזה"],
    login:["تسجيل الدخول","Sign in","כניסה"],
    signup:["إنشاء حساب","Create account","הרשמה"],
    edit:["تعديل الملف الشخصي","Edit profile","עריכת הפרופיל"],
    track:["تتبعي طلبك","Track your order","מעקב אחר ההזמנה"],
    progress:["تابعي حالة طلبك لحظة بلحظة","Follow your order at every step","עקבי אחר ההזמנה בכל שלב"],
    home:["الصفحة الرئيسية","Home","דף הבית"],
    all:["تسوقي جميع المنتجات","Shop all products","לכל המוצרים"],
    latest:["المجموعة الجديدة","New collection","הקולקציה החדשה"],
    offers:["العروض والخصومات","Offers & discounts","מבצעים והנחות"],
    account:["حسابي الشخصي","My account","החשבון שלי"],
    openAccount:["فتح الحساب","Open account","פתיחת החשבון"],
    orders:["طلباتي","My orders","ההזמנות שלי"],
    bag:["حقيبة التسوق","Shopping bag","סל הקניות"],
    wishlist:["المفضلة","Wishlist","מועדפים"],
    address:["عنوان التوصيل","Delivery address","כתובת למשלוח"],
    notifications:["الإشعارات","Notifications","התראות"],
    settings:["إعدادات الحساب","Account settings","הגדרות החשבון"],
    assistant:["مساعدتك الشخصية للتسوق والأزياء","Your personal shopping and style assistant","העוזרת האישית שלך לקניות ואופנה"],
    support:["تواصلي معنا","Contact us","יצירת קשר"],
    faq:["الأسئلة الشائعة","Frequently asked questions","שאלות נפוצות"],
    policies:["سياسة التبديل والتوصيل","Exchanges & delivery","החלפות ומשלוחים"],
    privacy:["الخصوصية والشروط","Privacy & terms","פרטיות ותנאים"],
    more:["المزيد من الأقسام والخدمات","More collections & services","עוד קטגוריות ושירותים"],
    size:["ما هو مقاسي؟","What is my size?","מה המידה שלי?"],
    reviews:["آراء عميلاتنا","Customer reviews","ביקורות לקוחות"],
    preferences:["إعدادات الخصوصية","Privacy preferences","הגדרות פרטיות"],
    reels:["الريلز","Reels","רילס"],
    install:["تثبيت التطبيق","Install app","התקנת האפליקציה"],
    update:["تحديث التطبيق","Update app","עדכון האפליקציה"],
    currency:["العملة · ₪","Currency · ₪","מטבע · ₪"],
    shekel:["الشيكل الإسرائيلي","Israeli new shekel","שקל חדש"],
    currencyNote:["الأسعار والدفع بالشيكل.","Prices and payment are in ILS.","המחירים והתשלום בשקלים."],
    language:["اللغة","Language","שפה"],
    instagram:["إنستغرام","Instagram","אינסטגרם"],
    facebook:["فيسبوك","Facebook","פייסבוק"],
    whatsapp:["خدمة العميلات عبر واتساب","Customer care on WhatsApp","שירות לקוחות בוואטסאפ"],
    logout:["تسجيل الخروج","Sign out","יציאה מהחשבון"]
  };
  function text(key) {
    const locale = document.documentElement.lang;
    return strings[key][locale==="en"?1:locale==="he"?2:0];
  }
  const paths = {
    pencil:'<path d="m4 16 12.8-12.8a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L8 20l-5 1zM14.5 5.5l4 4"/>',
    delivery:'<path d="M6 7V4a1 1 0 0 1 1-1h8v14H8m7-10h3l4 5v5h-1m-6 0h2M1 9h8M3 12h5m-6 3h3"/><circle cx="6" cy="17.5" r="2.25"/><circle cx="19" cy="17.5" r="2.25"/>',
    chevron:'<path d="m9 5 7 7-7 7"/>',
    pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    question:'<circle cx="12" cy="12" r="9.6"/><path d="M9 9a3 3 0 1 1 4.7 2.4C12 12.5 12 13 12 14m0 3h.01"/>',
    document:'<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8m-8 4h8"/>',
    supportChat:'<path d="M21.5 11.5a9.3 9.3 0 0 1-9.6 9.2 11 11 0 0 1-4.6-1L2 21l1.6-5.4a9.4 9.4 0 0 1 8.3-13.3 9.3 9.3 0 0 1 9.6 9.2Z"/>',
    stars:'<path d="m9 7 1.7 4.7a3 3 0 0 0 1.9 1.9L17 15l-4.4 1.4a3 3 0 0 0-1.9 1.9L9 23l-1.6-4.7a3 3 0 0 0-1.9-1.9L1 15l4.5-1.4a3 3 0 0 0 1.9-1.9zM18 1l1.4 3.6L23 6l-3.6 1.3L18 11l-1.3-3.7L13 6l3.7-1.4z"/>',
    globe:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2.5 9h19m-19 6h19"/>',
    logout:'<path d="M10 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h6m-1-9h12m-5-5 5 5-5 5"/>',
    more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
  };
  const icon = name => paths[name]
    ? '<svg class="store-inline-icon sd-'+name+'" viewBox="0 0 24 24" aria-hidden="true">'+paths[name]+'</svg>'
    : storeIcon(name);
  const panel=document.createElement("dialog");
  panel.id="espozaSidePanel";
  panel.setAttribute("aria-labelledby","sideMenuTitle");
  panel.innerHTML=`
    <div class="sd-shell">
      <div class="sd-head">
        <h2 id="sideMenuTitle" class="sd-hidden" tabindex="-1" autofocus></h2>
        <div class="sd-wordmark" dir="ltr">
          <svg viewBox="0 0 48 24" aria-hidden="true"><path d="M24 23Q18 12 3 10Q15 19 24 23M24 23Q30 12 45 10Q33 19 24 23M24 19Q22 8 11 3Q17 13 24 19M24 19Q26 8 37 3Q31 13 24 19"/></svg>
          ESPOZA<small>FASHION BRAND</small>
        </div>
        <button class="sd-close" type="button">${icon("close")}</button>
      </div>
      <div class="sd-profile"></div>
      <nav class="sd-scroll" aria-labelledby="sideMenuTitle">
        <div class="sd-main"></div>
        <section aria-labelledby="sideAccountTitle">
          <h3 id="sideAccountTitle"></h3>
          <div class="sd-account"></div>
        </section>
        <div class="esp-side-primary"></div>
        <div class="esp-side-services"></div>
        <details class="sd-extra">
          <summary class="sd-row">${icon("more")}<span id="sideMore"></span>${icon("chevron")}</summary>
          <div class="sd-collections"></div>
          <section id="recentProductsSection" hidden aria-labelledby="recentProductsTitle">
            <h3 id="recentProductsTitle"></h3><div id="recentProductsGrid"></div>
          </section>
          <div class="sd-additional"></div>
          <details class="sd-currency">
            <summary id="sideCurrencyTitle"></summary>
            <label><input type="radio" name="store-display-currency" value="ILS" checked aria-describedby="sideCurrencyNote">
              <span id="sideCurrencyName"></span> <bdi>₪ ILS</bdi></label>
            <p id="sideCurrencyNote"></p>
          </details>
        </details>
        <div class="sd-footer">
          <div class="sd-languages" role="group" dir="ltr">
            ${icon("globe")}
            <button type="button" lang="ar" data-language="ar">العربية</button>
            <button type="button" lang="en" data-language="en">English</button>
            <button type="button" lang="he" data-language="he">עברית</button>
          </div>
          <div class="sd-social"></div>
          <button type="button" class="sd-signout" hidden>${icon("logout")}<span></span></button>
          <small dir="ltr">© ${new Date().getFullYear()} Espoza Fashion Brand</small>
        </div>
      </nav>
    </div>`;
  document.body.append(panel);
  const find=selector=>panel.querySelector(selector);
  const scroll=find(".sd-scroll"), closeButton=find(".sd-close"), profile=find(".sd-profile");
  let opener,restoreOpener,closing,swipe;
  function navigate(action) {
    restoreOpener=false;
    panel.close();
    action();
  }
  function button(label,action,cls="") {
    const el=document.createElement("button");
    el.type="button";
    el.className=cls;
    el.textContent=label;
    el.onclick=()=>navigate(action);
    return el;
  }
  function row(label,symbol,action,description) {
    const link=typeof action==="string";
    const el=link?document.createElement("a"):button("",action);
    if(link){el.href=action;el.onclick=()=>panel.close();}
    el.className="sd-row";
    el.innerHTML=icon(symbol)+"<span></span>"+icon("chevron");
    const title=el.querySelector("span");
    title.textContent=label;
    if(description){
      const small=document.createElement("small");
      small.textContent=description;
      title.append(small);
      el.classList.add("sd-feature");
    }
    return el;
  }
  function accountMode(mode){
    if(customerAuthMode!=="recovery")setCustomerAuthMode(mode);
    window.openCustomerAccount(opener);
  }
  function memberSection(mode,target){
    window.openCustomerAccount(opener);
    if(!member())return;
    const control=$("memberNav").querySelector('[data-mode="'+mode+'"]');
    if(control?.getAttribute("aria-expanded")!=="true")control?.click();
    const field=$(target);
    field.scrollIntoView({block:"center"});
    if(mode==="edit")field.focus({preventScroll:true});
  }
  function member(){
    return customerProfile?.user_id && customerProfile.user_id===cartOwner &&
      customerAuthMode!=="recovery" && !$("customerAccountLoggedIn").classList.contains("hidden")
      ? customerProfile : null;
  }
  function renderProfile(){
    const person=member();
    const avatar=document.createElement("div"), copy=document.createElement("div");
    avatar.className="sd-avatar";
    avatar.innerHTML=icon("user");
    if(person?.portrait){
      const photo=new Image();
      photo.alt="";
      photo.onerror=()=>{avatar.innerHTML=icon("user");};
      photo.src=person.portrait;
      avatar.replaceChildren(photo);
    }
    const title=document.createElement("strong");
    title.textContent=text(person?"welcome":cartOwner?"account":"guest");
    copy.append(title);
    if(person){
      const name=person.name||person.username;
      if(name){
        const full=document.createElement("bdi");
        full.textContent=name;
        title.append(" ",full);
      }
      const email=$("customerAccountEmail").textContent.trim()||person.email;
      for(const value of new Set([email,person.phone])){
        if(!value)continue;
        const detail=document.createElement("bdi");
        detail.dir="ltr";
        detail.textContent=value;
        copy.append(detail);
      }
      const edit=button(text("edit"),()=>memberSection("edit","customerProfileName"),"sd-edit");
      edit.insertAdjacentHTML("afterbegin",icon("pencil"));
      copy.append(edit);
    }else if(cartOwner){
      // A session may exist before the profile loads, or after a failed fetch.
      copy.append(button(text("openAccount"),()=>window.openCustomerAccount(opener),"sd-edit"));
    }else{
      const actions=document.createElement("div");
      actions.className="sd-auth";
      actions.append(button(text("login"),()=>accountMode("login")),button(text("signup"),()=>accountMode("signup")));
      copy.append(actions);
    }
    profile.replaceChildren(avatar,copy);
    find(".sd-signout").hidden=!person;
    updateCounts();
  }
  function updateCounts(){
    const orderCount=member()?$("customerOrders").querySelectorAll(".customer-order-card").length:0;
    const bagCount=Number($("cartCount").textContent);
    for(const [key,value] of [["orders",orderCount],["bag",bagCount]]){
      const badge=find('[data-count="'+key+'"]');
      badge.hidden=!(value>0);
      badge.textContent=value>0?String(value):"";
    }
  }
  function counted(key,symbol,action){
    const el=row(text(key),symbol,action);
    const badge=document.createElement("bdi");
    badge.dataset.count=key;
    el.lastElementChild.before(badge);
    return el;
  }
  function renderSocial(){
    const links=[];
    for(const [key,id] of [["instagram","footerContactInstagram"],["facebook","footerContactFacebook"],["whatsapp","whatsappHeader"]]){
      const source=$(id);
      if(!source?.getAttribute("href")||source.getAttribute("href")==="#"||source.protocol!=="https:")continue;
      const link=document.createElement("a");
      link.href=source.href;
      link.target="_blank";
      link.rel="noopener noreferrer";
      link.setAttribute("aria-label",text(key));
      link.className="sd-"+key;
      link.onclick=()=>panel.close();
      links.push(link);
    }
    find(".sd-social").replaceChildren(...links);
  }
  function homeSection(id){
    if(id==="homeRestocked"||document.body.dataset.storeView==="collection")window.goStoreHome({scroll:false});
    if(id==="homeRestocked")$("storeRestockedTitle").focus({preventScroll:true});
    window.smoothToSection(id);
  }
  function assistant(faq=false){
    if(location.hash==="#account")window.goStoreHome({scroll:false});
    window.toggleEspozaAssistant(true);
    if(faq){
      // Elara loads published answers on opening. Its existing quick questions
      // are above the conversation, at the start of the feed.
      $("espozaAssistantFaq").open=true;
      const feed=$("espozaAssistantMessages");
      feed.scrollTop=0;
    }
  }
  function category(label,symbol,slug){
    const el=row(label,symbol,()=>window.goCategory(slug));
    if(document.body.dataset.storeView==="collection" && currentCategory===slug)el.setAttribute("aria-current","page");
    return el;
  }
  function renderMenu(){
    $("sideMenuTitle").textContent=text("menu");
    $("sideAccountTitle").textContent=text("account");
    $("sideMore").textContent=text("more");
    $("sideCurrencyTitle").textContent=text("currency");
    $("sideCurrencyName").textContent=text("shekel");
    $("sideCurrencyNote").textContent=text("currencyNote");
    closeButton.setAttribute("aria-label",text("close"));
    find(".sd-languages").setAttribute("aria-label",text("language"));
    find(".sd-signout span").textContent=text("logout");
    panel.querySelectorAll("[data-language]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.language===document.documentElement.lang)));
    const tracking=row(text("track"),"delivery",()=>window.openTrackingPage(),text("progress"));
    tracking.classList.add("sd-track");
    const home=row(text("home"),"home",()=>window.goStoreHome());
    if(document.body.dataset.storeView!=="collection")home.setAttribute("aria-current","page");
    find(".sd-main").replaceChildren(tracking,home,category(text("all"),"grid","all-products"),
      category(text("latest"),"stars","latest"),category(text("offers"),"tag","offers"));
    const account=find(".sd-account");
    account.replaceChildren(
      counted("orders","parcel",()=>memberSection("orders","memberOrders")),
      counted("bag","bag",()=>window.openCartModal()),
      row(text("wishlist"),"heart",()=>window.scrollToWishlist()),
      row(text("address"),"pin",()=>memberSection("edit","customerProfileAddress"))
    );
    account.append(row(text("settings"),"gear",()=>window.openCustomerAccount(opener)));
    syncNotifications();
    const elara=row("Elara AI","stars",()=>assistant(),text("assistant"));
    elara.classList.add("sd-elara");
    find(".esp-side-primary").replaceChildren(elara);
    const questions=$("espozaAssistantQuickQuestions") || !$("espozaAssistantFaq").hidden;
    find(".esp-side-services").replaceChildren(
      row(text("support"),"supportChat",()=>window.openSupportPage()),
      ...(questions?[row(text("faq"),"question",()=>assistant(true))]:[]),
      row(text("policies"),"shield",policyUrl()),
      row(text("privacy"),"document",policyUrl("privacy"))
    );
    renderExtras();
    renderProfile();
    renderSocial();
  }
  function syncNotifications(){
    const app=window.espozaApp;
    const link=find(".sd-notifications");
    if(!app?.canManageNotifications?.()){link?.remove();return;}
    if(link)return;
    const notifications=row(text("notifications"),"bell",()=>app.openNotificationSettings());
    notifications.classList.add("sd-notifications");
    find(".sd-account").lastElementChild.before(notifications);
  }
  // On a first visit the service worker can finish starting after the drawer opens.
  let capabilityTimer;
  function checkCapabilities(){
    if(!panel.open)return;
    clearTimeout(capabilityTimer);
    capabilityTimer=setTimeout(()=>{if(panel.open)syncNotifications();},500);
  }
  window.addEventListener("load",checkCapabilities,{once:true});
  navigator.serviceWorker?.addEventListener("controllerchange",checkCapabilities);
  function renderExtras(){
    const app=window.espozaApp;
    const symbols={dresses:"dress",sets:"quality","winter-sets":"coat","winter-dresses":"dress"};
    const collections=find(".sd-collections");
    collections.replaceChildren();
    for(const [slug,name] of window.visibleShopCategories()){
      if(!["offers","latest","all-products"].includes(slug))collections.append(category(name,symbols[slug]||"grid",slug));
    }
    find(".sd-restocked")?.remove();
    if(!$("homeRestocked").hidden){
      const restocked=row(restockedCopy().title,"measure",()=>homeSection("homeRestocked"));
      restocked.classList.add("sd-restocked");
      find(".sd-main").append(restocked);
    }
    collections.append(row(text("size"),"measure",()=>window.openWeightGuide()));
    renderRecentProducts();
    const extra=find(".sd-additional");
    extra.replaceChildren(
      row(text("reviews"),"chat",()=>homeSection("publicWishesSection")),
      row(text("preferences"),"shield",()=>{
        $("analyticsNotice").hidden=false;
        $("analyticsDecline").focus();
      })
    );
    if(!$("storeReels").hidden)extra.append(row(text("reels"),"sparkle",()=>homeSection("storeReels")));
    if(app?.canInstall?.())extra.append(row(text("install"),"bag",()=>app.install()));
    if(app?.hasUpdate?.())extra.append(row(text("update"),"bell",()=>app.openUpdate()));
  }

  // Observe the existing rendered account while the dialog is visible. No extra
  // auth, profile, orders or cart requests are made to populate the drawer.
  const accountChanges=new MutationObserver(()=>{
    if(!panel.open)return;
    renderProfile();
    renderRecentProducts();
  });
  const counts=new MutationObserver(()=>{if(panel.open)updateCounts();});
  const social=new MutationObserver(()=>{if(panel.open)renderSocial();});
  const catalogue=new MutationObserver(()=>{if(panel.open)renderExtras();});
  function watch(){
    catalogue.observe($("categories"),{attributes:true,attributeFilter:["data-content"]});
    for(const id of ["storeReels","homeRestocked"])catalogue.observe($(id),{attributes:true,attributeFilter:["hidden"]});
    accountChanges.observe($("customerAccountLoggedIn"),{attributes:true,attributeFilter:["class"]});
    for(const id of ["customerAccountEmail","portrait","memberName"])accountChanges.observe($(id),{childList:true});
    counts.observe($("cartCount"),{childList:true});
    counts.observe($("customerOrders"),{childList:true});
    for(const id of ["footerContactInstagram","footerContactFacebook","whatsappHeader"]){
      social.observe($(id),{attributes:true,attributeFilter:["href"]});
    }
  }
  const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const direction=()=>document.documentElement.dir==="rtl"?1:-1;
  function dismiss(){
    if(!panel.open||closing)return;
    if(reduceMotion.matches){panel.close();return;}
    panel.classList.add("sd-closing");
    closing=setTimeout(()=>panel.close(),300);
  }
  function clearSwipe(){
    swipe=null;
    panel.classList.remove("sd-dragging");
    panel.style.removeProperty("--drag");
  }
  panel.addEventListener("touchstart",event=>{
    if(event.touches.length!==1||closing||!panel.contains(event.target)||event.target===panel){
      clearSwipe();return;
    }
    const {clientX:x,clientY:y}=event.touches[0];
    swipe={x,y,started:performance.now(),distance:0};
  },{passive:true});
  panel.addEventListener("touchmove",event=>{
    if(!swipe||event.touches.length!==1)return;
    const touch=event.touches[0];
    const dx=(touch.clientX-swipe.x)*direction(),dy=Math.abs(touch.clientY-swipe.y);
    if(!swipe.distance){
      if(dy>8&&dy>dx||dx< -8){clearSwipe();return;}
      if(dx<10||dx<dy*1.4)return;
      panel.classList.add("sd-dragging");
    }
    if(event.cancelable)event.preventDefault();
    swipe.distance=Math.max(0,dx);
    if(!reduceMotion.matches)panel.style.setProperty("--drag",swipe.distance*direction()+"px");
  },{passive:false});
  panel.addEventListener("touchend",()=>{
    if(!swipe)return;
    const {distance,started}=swipe;
    const finish=distance>panel.clientWidth*.26||(distance>48&&performance.now()-started<240);
    clearSwipe();
    if(finish)dismiss();
  });
  panel.addEventListener("touchcancel",clearSwipe);
  closeButton.onclick=dismiss;
  $("recentProductsSection").addEventListener("click",event=>{
    if(event.target.closest(".recent-product"))restoreOpener=false;
  },true);
  find(".sd-signout").onclick=()=>navigate(()=>window.customerLogout());
  panel.addEventListener("cancel",event=>{event.preventDefault();dismiss();});
  panel.addEventListener("click",event=>{
    if(event.target===panel)dismiss();
    const language=event.target.closest("button[data-language]")?.dataset.language;
    if(language)window.setStoreLanguage(language);
  });
  panel.addEventListener("close",()=>{
    if(panel.open)return;
    accountChanges.disconnect();
    counts.disconnect();
    social.disconnect();
    catalogue.disconnect();
    clearTimeout(closing);
    clearTimeout(capabilityTimer);
    closing=null;
    clearSwipe();
    panel.classList.remove("sd-closing");
    document.body.classList.remove("esp-side-lock");
    trigger.setAttribute("aria-expanded","false");
    profile.replaceChildren();
    find(".sd-signout").hidden=true;
    for(const badge of panel.querySelectorAll("[data-count]"))badge.replaceChildren();
    $("recentProductsGrid").replaceChildren();
    if(restoreOpener)opener?.focus({preventScroll:true});
    opener=null;
  });
  window.addEventListener("espoza:languagechange",()=>{
    if(!panel.open)return;
    const y=scroll.scrollTop;
    clearSwipe();
    renderMenu();
    scroll.scrollTop=y;
  });
  trigger.setAttribute("aria-haspopup","dialog");
  trigger.setAttribute("aria-controls",panel.id);
  trigger.setAttribute("aria-expanded","false");
  window.openCustomerMenu=source=>{
    if(panel.open)return;
    opener=source===trigger?source:document.activeElement;
    restoreOpener=true;
    renderMenu();
    panel.showModal();
    scroll.scrollTop=0;
    document.body.classList.add("esp-side-lock");
    trigger.setAttribute("aria-expanded","true");
    checkCapabilities();
    watch();
  };
})();
