(() => {
  "use strict";
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const copy = {
    ar:["إيقاف الحركة التلقائية","تشغيل الحركة التلقائية"],
    en:["Pause automatic movement","Play automatic movement"],
    he:["השהיית תנועה אוטומטית","הפעלת תנועה אוטומטית"],
  };

  function setupMotion(section, surface, button, interval, advance, swipe) {
    let playing = !media.matches;
    let visible = true;
    let hover = false;
    let holdUntil = 0;
    let start;
    let timer;
    function updateButton() {
      const labels = copy[document.documentElement.lang] || copy.ar;
      const label = labels[playing ? 0 : 1];
      button.title = label;
      button.setAttribute("aria-label",label);
      button.setAttribute("aria-pressed",String(!playing));
      button.textContent = playing ? "⏸" : "▶";
    }
    function later() {
      clearTimeout(timer);
      if (!playing || !visible || document.hidden) return;
      timer = setTimeout(() => {
        if (!section.hidden && !hover && !surface.contains(document.activeElement) &&
            Date.now()>=holdUntil && !document.querySelector("dialog[open],.modal.open")) advance();
        later();
      },interval);
    }
    function hold() { holdUntil=Date.now()+interval*1.5; }
    button.addEventListener("click",() => { playing=!playing;updateButton();later(); });
    surface.addEventListener("pointerenter",event => { if(event.pointerType==="mouse")hover=true; });
    surface.addEventListener("pointerleave",() => { hover=false; });
    surface.addEventListener("pointerdown",hold);
    surface.addEventListener("wheel",hold,{passive:true});
    if (swipe) {
      surface.addEventListener("touchstart",event=>{
        hold();
        start=event.touches.length===1?event.touches[0]:null;
      },{passive:true});
      surface.addEventListener("touchend",event=>{
        const end=event.changedTouches[0];
        if(start&&end){
          const x=end.clientX-start.clientX,y=end.clientY-start.clientY;
          if(Math.abs(x)>48&&Math.abs(x)>Math.abs(y)*1.4) swipe(x<0?1:-1);
        }
        start=null;
      },{passive:true});
      surface.addEventListener("touchcancel",()=>{start=null;},{passive:true});
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;later();},{threshold:.15}).observe(surface);
    }
    media.addEventListener("change",event=>{playing=!event.matches;updateButton();later();});
    document.addEventListener("visibilitychange",later);
    window.addEventListener("espoza:languagechange",updateButton);
    window.addEventListener("pagehide",()=>clearTimeout(timer));
    window.addEventListener("pageshow",later);
    updateButton();
    later();
  }

  const hero=document.getElementById("storeHeroGallery");
  const feedback=document.getElementById("feedbackShowcase");
  setupMotion(hero,document.getElementById("hero"),document.getElementById("storeSlidePause"),5500,()=>moveSlide(1),moveSlide);
  setupMotion(feedback.parentElement,feedback,document.getElementById("feedbackPause"),4200,()=>{
    const maximum=feedback.scrollWidth-feedback.clientWidth;
    if(maximum<=2)return;
    if(Math.abs(feedback.scrollLeft)>=maximum-3)feedback.scrollTo({left:0,behavior:"smooth"});
    else moveFeedbackGallery(1);
  });
})();
