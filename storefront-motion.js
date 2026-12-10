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
    let holdUntil = 0;
    let start;
    let timer;
    let previousFrame;
    function updateButton() {
      const labels = copy[document.documentElement.lang] || copy.ar;
      const label = labels[playing ? 0 : 1];
      button.title = label;
      button.setAttribute("aria-label",label);
      button.setAttribute("aria-pressed",String(!playing));
      if(button.id==="storeSlidePause"){
        button.innerHTML=playing
          ? '<svg class="store-inline-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14m6-14v14"/></svg>'
          : '<svg class="store-inline-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 11 7-11 7z"/></svg>';
      }else button.textContent = playing ? "⏸" : "▶";
    }
    function stop() {
      if(interval)clearTimeout(timer);
      else cancelAnimationFrame(timer);
      previousFrame=undefined;
    }
    function schedule() {
      if(!playing||!visible||document.hidden)return;
      timer=interval?setTimeout(tick,interval):requestAnimationFrame(tick);
    }
    function tick(now) {
      if(!section.hidden&&!surface.contains(document.activeElement)&&!button.parentElement.contains(document.activeElement)&&
         Date.now()>=holdUntil&&!document.querySelector("dialog[open],.modal.open")){
        advance(Math.min(50,now-(previousFrame??now)));
      }
      previousFrame=now;
      schedule();
    }
    function later() { stop();schedule(); }
    function hold() { holdUntil=Date.now()+(interval||1500); }
    button.addEventListener("click",() => { playing=!playing;updateButton();later(); });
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
    window.addEventListener("pagehide",stop);
    window.addEventListener("pageshow",later);
    updateButton();
    later();
    return hold;
  }

  const hero=document.getElementById("storeHeroGallery");
  const feedback=document.getElementById("feedbackShowcase");
  setupMotion(hero,document.getElementById("hero"),document.getElementById("storeSlidePause"),5500,()=>moveSlide(1),moveSlide);
  let feedbackPosition;
  const holdFeedback=setupMotion(feedback.parentElement,feedback,document.getElementById("feedbackPause"),0,elapsed=>{
    if(!feedback.hasAttribute("data-feedback-loop"))return;
    const track=feedback.firstElementChild;
    const repeat=track.querySelector("[data-feedback-repeat]");
    const distance=repeat.offsetLeft-track.firstElementChild.offsetLeft;
    if(distance<=0)return;

    // Keep subpixel progress even on browsers that round each scroll position.
    const rendered=feedback.scrollLeft;
    if(feedbackPosition===undefined||Math.abs(rendered-feedbackPosition)>2)feedbackPosition=rendered;
    feedbackPosition=(feedbackPosition+elapsed*.055)%distance;
    feedback.scrollLeft=feedbackPosition;
  });
  document.getElementById("feedbackPrevious").addEventListener("click",holdFeedback);
  document.getElementById("feedbackNext").addEventListener("click",holdFeedback);
})();
