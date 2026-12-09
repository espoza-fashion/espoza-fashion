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
    const effects = document.getElementById("espozaSeasonEffects");
    banner.hidden = !template.messages[locale] && !template.background && !template.ornaments;
    heading.textContent = template.messages[locale];
    effects.replaceChildren();
    if (template.motion && active === "christmas" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (let i=0;i<18;i++) {
        const flake = document.createElement("i");
        flake.style.setProperty("--flake-x",((i*37)%100)+"%");
        flake.style.setProperty("--flake-delay",(-i*.79)+"s");
        flake.style.setProperty("--flake-time",(9+i%7)+"s");
        effects.append(flake);
      }
    }
  }
  window.EspozaSeasons=Object.freeze({names,normalize,apply});
})();
