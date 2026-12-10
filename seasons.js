(() => {
  "use strict";

  const names = ["base", "christmas", "fitr", "adha"];
  const greetings = {
    base: {ar:"",en:"",he:""},
    christmas: {ar:"عيد ميلاد مجيد",en:"Merry Christmas",he:"חג מולד שמח"},
    fitr: {ar:"عيد فطر مبارك",en:"Eid al-Fitr Mubarak",he:"עיד אל־פיטר מבורך"},
    adha: {ar:"عيد أضحى مبارك",en:"Eid al-Adha Mubarak",he:"עיד אל־אדחא מבורך"},
  };
  const colors = {base:"#faf7f2",christmas:"#143d32",fitr:"#432858",adha:"#173e3a"};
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
    opening.dataset.opening=active;
    opening.toggleAttribute("data-opening-ornaments",template.ornaments);
    opening.toggleAttribute("data-opening-background",!!template.background);
    document.getElementById("splashTag").textContent=template.messages[locale]||openingCopy[locale].base;
    document.getElementById("splashBrand").textContent=locale==="ar"?"إسبوزا":"Espoza";
    document.getElementById("splashSince").textContent={ar:"منذ 2019",en:"Since 2019",he:"מאז 2019"}[locale];
    document.getElementById("espozaSplashSkip").textContent=openingCopy[locale].skip;
  }

  function closeOpening() {
    const opening=document.getElementById("espozaSplash");
    if (!opening) return;
    opening.classList.add("hide");
  }

  function startOpening() {
    const opening=document.getElementById("espozaSplash");
    if (!opening||opening.classList.contains("hide")) return;
    opening.addEventListener("keydown",event=>{
      if(event.key==="Escape"){event.preventDefault();closeOpening();}
    });
    setTimeout(closeOpening,matchMedia("(prefers-reduced-motion: reduce)").matches?900:1500);
  }

  let lastRender;
  function apply(config, language) {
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
    banner.hidden = !template.messages[locale] && !template.background && !template.ornaments;
    heading.textContent = template.messages[locale];
    renderOpening(active,template,locale);
  }
  window.EspozaSeasons=Object.freeze({names,normalize,apply,startOpening,closeOpening});
})();
