(() => {
  "use strict";
  const input = document.getElementById("searchInput");
  if (!input) return;

  const phrases = {
    ar: ["هل تبحثين عن منتج معيّن؟", "ابحثي عن إطلالتك القادمة", "اكتشفي أحدث الأطقم الشتوية", "اختاري فستانك المفضّل"],
    en: ["Looking for something specific?", "Find your next look", "Discover the latest winter sets", "Choose your favourite dress"],
    he: ["מחפשת פריט מסוים?", "מצאי את הלוק הבא שלך", "גלי את הסטים החורפיים החדשים", "בחרי את השמלה האהובה עלייך"],
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let timeout;
  let phrase = 0;
  let length = 0;
  let deleting = false;

  function canAnimate() {
    return visible && !document.hidden && !reduced.matches &&
      document.activeElement !== input && !input.value;
  }

  function step() {
    if (!canAnimate()) return;
    const list = phrases[document.documentElement.lang] || phrases.ar;
    const letters = Array.from(list[phrase]);
    length += deleting ? -1 : 1;
    input.placeholder = letters.slice(0, length).join("");
    let delay = deleting ? 36 : 82;
    if (length === letters.length) {
      delay = 2100;
      deleting = true;
    } else if (length === 0) {
      phrase = (phrase + 1) % list.length;
      delay = 340;
      deleting = false;
    }
    timeout = setTimeout(step, delay);
  }

  function reset() {
    clearTimeout(timeout);
    input.placeholder = input.dataset.searchPlaceholder || input.getAttribute("aria-label") || "";
    phrase = 0;
    length = 0;
    deleting = false;
    if (canAnimate()) timeout = setTimeout(step, 950);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      reset();
    }).observe(input);
  } else visible = true;

  for (const event of ["focus", "blur", "input"]) input.addEventListener(event, reset);
  window.addEventListener("espoza:languagechange", reset);
  window.addEventListener("pagehide", () => clearTimeout(timeout));
  window.addEventListener("pageshow", reset);
  document.addEventListener("visibilitychange", reset);
  reduced.addEventListener("change", reset);
  reset();
})();
