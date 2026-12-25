(() => {
  "use strict";

  const names = ["base", "christmas", "fitr", "adha"];
  const greetings = {
    base: {ar:"",en:"",he:""},
    christmas: {ar:"عيد ميلاد مجيد",en:"Merry Christmas",he:"חג מולד שמח"},
    fitr: {ar:"عيد فطر مبارك",en:"Eid al-Fitr Mubarak",he:"עיד אל־פיטר מבורך"},
    adha: {ar:"عيد أضحى مبارك",en:"Eid al-Adha Mubarak",he:"עיד אל־אדחא מבורך"},
  };
  const colors = {base:"#faf7f2",christmas:"#641d32",fitr:"#432858",adha:"#173e3a"};
  const languages = ["ar","en","he"];
  function seasonUrl(value) {
    if (typeof value !== "string" || !value.trim() || value.length > 1500) return "";
    try {
      const url = new URL(value, location.href);
      return (url.origin === location.origin || url.protocol === "https:") && !url.username && !url.password ? url.href : "";
    } catch { return ""; }
  }
  function normalize(config) {
    return {
      active: names.includes(config?.active) ? config.active : "base",
      templates: Object.fromEntries(names.map(name => {
        const template = config?.templates?.[name];
        return [name, {
          color: /^#[\da-f]{6}$/i.test(template?.color) ? template.color : colors[name],
          background: seasonUrl(template?.background),
          ornaments: template?.ornaments !== false && (name !== "base" || !!template?.ornaments),
          motion: template?.motion !== false && (name !== "base" || !!template?.motion),
          messages: Object.fromEntries(languages.map(language => {
            const saved = template?.messages?.[language];
            return [language, typeof saved === "string" ? saved.slice(0,100) : greetings[name][language]];
          })),
        }];
      })),
    };
  }

  const openingCopy = {
    ar:{base:"خيارك للتألق",skip:"تخطّي الافتتاحية"},
    en:{base:"Your Style, Your Shine",skip:"Skip opening"},
    he:{base:"הסגנון שלך, הזוהר שלך",skip:"דילוג על הפתיחה"},
  };

  function renderOpening(active,template,locale) {
    const opening=document.getElementById("espozaSplash");
    if (!opening) return;
    const changed=opening.dataset.opening!==active;
    opening.dataset.opening=active;
    if(changed)scheduleOpening();
    opening.toggleAttribute("data-opening-ornaments",template.ornaments);
    opening.toggleAttribute("data-opening-background",!!template.background);
    document.getElementById("splashTag").textContent=template.messages[locale]||openingCopy[locale].base;
    document.getElementById("splashBrand").textContent="Espoza";
    document.getElementById("splashSince").textContent={ar:"منذ 2019",en:"Since 2019",he:"מאז 2019"}[locale];
    const christmas=active==="christmas";
    if(christmas){
      document.getElementById("splashBrand").textContent="ESPOZA";
      document.getElementById("splashSince").textContent="FASHION BRAND";
      document.getElementById("splashTag").textContent=template.messages[locale]||greetings.christmas[locale];
    }
    document.getElementById("espozaSplashSkip").textContent=christmas?holidayCopy[locale][0]:openingCopy[locale].skip;
  }

  const holidayCopy={
    ar:["ادخلي المتجر","إعادة الافتتاحية","إيقاف الثلج","تشغيل الثلج"],
    en:["Enter boutique","Replay opening","Pause snow","Resume snow"],
    he:["כניסה לחנות","הצגת הפתיח שוב","עצירת השלג","הפעלת השלג"]
  };
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let closeTimer, replayTarget, snowPaused=false;
  const splash=()=>document.getElementById("espozaSplash");
  function closeOpening(){
    clearTimeout(closeTimer);
    splash()?.classList.add("hide");
    replayTarget?.focus({preventScroll:true});
    replayTarget=null;
  }
  function scheduleOpening(){
    clearTimeout(closeTimer);
    if(!splash()||splash().classList.contains("hide"))return;
    const christmas=splash().dataset.opening==="christmas";
    closeTimer=setTimeout(closeOpening,christmas?5600:reduced.matches?900:1500);
  }
  function startOpening(){
    const opening=splash();
    if(!opening||opening.classList.contains("hide"))return;
    if(location.hash==="#account"||new URLSearchParams(location.search).has("policy")){
      closeOpening();
      return;
    }
    // Use only the last known seasonal design while the public settings load.
    try{
      const cached=JSON.parse(sessionStorage.getItem("espozaChristmasDesign")||"null");
      if(cached)renderOpening("christmas",normalize({templates:{christmas:cached}}).templates.christmas,
        languages.includes(document.documentElement.lang)?document.documentElement.lang:"ar");
    }catch{}
    document.addEventListener("keydown",event=>{
      if(opening.classList.contains("hide")||!opening.getClientRects().length)return;
      if(event.key==="Escape"){event.preventDefault();closeOpening();}
      if(event.key==="Tab"){event.preventDefault();document.getElementById("espozaSplashSkip").focus();}
    });
    scheduleOpening();
  }

  function snowfall(container,id,count){
    if(document.getElementById(id))return;
    const layer=document.createElement("div");
    layer.id=id;
    layer.className="noel-snow";
    layer.setAttribute("aria-hidden","true");
    for(let i=0;i<count;i++){
      const particle=document.createElement("span");
      const size=i%3===0?12+Math.random()*15:2+Math.random()*3;
      particle.style.cssText="left:"+Math.random()*100+"%;width:"+size+"px;opacity:"+(0.28+Math.random()*.59)+
        ";animation-duration:"+(10+Math.random()*15)+"s;animation-delay:-"+Math.random()*26+"s;--drift:"+(Math.random()*140-70)+"px";
      layer.append(particle);
    }
    container.append(layer);
  }
  function decorateChristmas(active,template,locale){
    const header=document.querySelector("body > header, #authGate .auth-card, body > main");
    if(!header)return;
    let ribbon=document.getElementById("noelRibbon");
    const enabled=active==="christmas";
    if(!enabled||!template.motion){
      document.getElementById("espozaSeasonEffects")?.remove();
      document.getElementById("espozaOpeningSnow")?.remove();
    }
    if(!enabled){ribbon?.remove();document.body.removeAttribute("data-noel-paused");return;}
    if(!ribbon){
      ribbon=document.createElement("div");
      ribbon.id="noelRibbon";
      const replay=document.createElement(splash()?"button":"span");
      if(splash())replay.type="button";
      if(splash())replay.onclick=()=>{
        replayTarget=replay;
        splash().classList.remove("hide");
        document.getElementById("espozaSplashSkip").focus({preventScroll:true});
        scheduleOpening();
      };
      const toggle=document.createElement("button");
      toggle.type="button";
      toggle.id="noelMotion";
      ribbon.append(replay,toggle);
      header.before(ribbon);
    }
    const [replay,toggle]=ribbon.children;
    const copy=holidayCopy[locale];
    replay.textContent=template.messages[locale]||greetings.christmas[locale];
    if(splash())replay.title=copy[1];
    if(splash())replay.setAttribute("aria-label",replay.textContent+" · "+copy[1]);
    toggle.hidden=!template.motion;
    function setSnow(){
      document.body.toggleAttribute("data-noel-paused",snowPaused);
      toggle.title=copy[snowPaused?3:2];
      toggle.setAttribute("aria-label",toggle.title);
    }
    toggle.onclick=()=>{snowPaused=!snowPaused;setSnow();};
    setSnow();
    if(template.motion){
      snowfall(document.body,"espozaSeasonEffects",42);
      if(splash())snowfall(splash(),"espozaOpeningSnow",74);
    }
  }

  let lastRender,storeSettingsReceived=false,earlySettings;
  function apply(config, language) {
    if(config===undefined && earlySettings!==undefined)config=earlySettings;
    if(config===undefined && splash()?.dataset.opening==="christmas")return;
    const settings = normalize(config);
    const {active} = settings;
    const template = settings.templates[active];
    const locale = languages.includes(language) ? language : "ar";
    const signature = JSON.stringify([active,template,locale]);
    if (signature === lastRender) return;
    lastRender = signature;
    const body = document.body;
    body.classList.toggle("espoza-christmas",active === "christmas");
    body.dataset.espozaSeason = active;
    body.toggleAttribute("data-season-ornaments",template.ornaments);
    body.toggleAttribute("data-season-motion",template.motion);
    body.style.setProperty("--season-color",template.color);
    body.style.setProperty("--season-image",template.background ? "url("+JSON.stringify(template.background)+")" : "none");
    body.toggleAttribute("data-season-background",!!template.background);
    const banner = document.getElementById("espozaSeasonBanner");
    const heading = document.getElementById("espozaSeasonGreeting");
    if(banner)banner.hidden = !template.messages[locale] && !template.background && !template.ornaments;
    if(heading)heading.textContent = template.messages[locale];
    if(config!==undefined){
      try{
        if(active==="christmas")sessionStorage.setItem("espozaChristmasDesign",JSON.stringify(template));
        else sessionStorage.removeItem("espozaChristmasDesign");
      }catch{}
    }
    renderOpening(active,template,locale);
    decorateChristmas(active,template,locale);
  }
  // Start the public design lookup before the rest of the store SDK loads.
  // Never include the page URL, an order identifier or a user token.
  const mode=document.currentScript?.dataset.seasonPage;
  if(mode){
    let config;
    const update=()=>{
      if(!document.body||document.readyState==="loading"||config===undefined)return;
      if(mode==="home" && storeSettingsReceived)return;
      earlySettings=config;
      apply(config,document.documentElement.lang);
    };
    try{
      const cached=JSON.parse(sessionStorage.getItem("espozaChristmasDesign")||"null");
      if(cached)config={active:"christmas",templates:{christmas:cached}};
    }catch{}
    document.addEventListener("DOMContentLoaded",update,{once:true});
    if(mode!=="home")new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
    const db=window.EspozaStoreConfig;
    if(db)fetch(db.url+"/rest/v1/store_settings?select=value&key=eq.espoza_seasons&limit=1",{
      headers:{apikey:db.key},referrerPolicy:"no-referrer",credentials:"omit"
    }).then(response=>response.ok?response.json():null).then(rows=>{
      if(!Array.isArray(rows))return;
      config=rows[0]?.value||null;
      update();
    }).catch(()=>{});
  }
  window.EspozaSeasons=Object.freeze({names,normalize,startOpening,closeOpening,apply(config,language){
    if(config!==undefined)storeSettingsReceived=true;
    apply(config,language);
  }});
})();
