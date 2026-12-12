(() => {
  "use strict";
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const copy = {
    ar:["إيقاف الحركة التلقائية","تشغيل الحركة التلقائية"],
    en:["Pause automatic movement","Play automatic movement"],
    he:["השהיית תנועה אוטומטית","הפעלת תנועה אוטומטית"],
  };

  const trustPause=document.getElementById("trustPause");
  function updateTrustLabel(){
    const labels=copy[document.documentElement.lang]||copy.ar;
    trustPause.setAttribute("aria-label",labels[trustPause.getAttribute("aria-pressed")==="true"?1:0]);
  }
  trustPause.addEventListener("click",()=>{
    const paused=trustPause.getAttribute("aria-pressed")!=="true";
    trustPause.setAttribute("aria-pressed",String(paused));
    document.getElementById("trust").classList.toggle("trust-paused",paused);
    updateTrustLabel();
  });
  window.addEventListener("espoza:languagechange",updateTrustLabel);
  updateTrustLabel();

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
      button.innerHTML=playing
          ? '<svg class="store-inline-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14m6-14v14"/></svg>'
          : '<svg class="store-inline-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 11 7-11 7z"/></svg>';
    }
    function stop() {
      if(interval)clearTimeout(timer);
      else cancelAnimationFrame(timer);
      previousFrame=undefined;
    }
    function schedule() {
      if(!playing||!visible||section.hidden||document.hidden)return;
      timer=interval?setTimeout(tick,interval):requestAnimationFrame(tick);
    }
    function tick(now) {
      if(!section.hidden&&!surface.contains(document.activeElement)&&(document.activeElement===button||!button.parentElement.contains(document.activeElement))&&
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

  if("IntersectionObserver" in window&&!media.matches){
    const entrance=new IntersectionObserver((entries,observer)=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        entry.target.classList.add("luxury-enter");
        observer.unobserve(entry.target);
      }
    },{threshold:.12});
    document.querySelectorAll("#trust,#homeNewArrivals,#homeBestSellers,#storeReels").forEach(section=>entrance.observe(section));
    // Reveal each row as it enters the viewport, including cards replaced by live data.
    const categories=document.getElementById("categories");
    const cards=new IntersectionObserver(entries=>{
      for(const entry of entries)entry.target.classList.toggle("category-in",entry.isIntersecting);
    },{threshold:0});
    function observeCards(){
      cards.disconnect();
      categories.querySelectorAll(".shop-category-card").forEach(card=>cards.observe(card));
    }
    new MutationObserver(observeCards).observe(categories,{childList:true});
    observeCards();
    const offers=document.getElementById("homeOffers");
    if(offers.getAttribute("aria-busy")==="true"){
      const watchLoading=new MutationObserver(()=>{
        if(offers.getAttribute("aria-busy")==="true")return;
        entrance.observe(offers);
        watchLoading.disconnect();
      });
      watchLoading.observe(offers,{attributeFilter:["aria-busy"]});
    }else entrance.observe(offers);
  }

  const hero=document.getElementById("storeHeroGallery");
  const feedback=document.getElementById("feedbackShowcase");
  setupMotion(hero,document.getElementById("hero"),document.getElementById("storeSlidePause"),5500,()=>moveSlide(1),moveSlide);
  let feedbackPosition;
  const holdFeedback=setupMotion(feedback.parentElement,feedback,document.getElementById("feedbackPause"),0,elapsed=>{
    if(!feedback.hasAttribute("data-feedback-loop"))return;
    const track=feedback.firstElementChild;
    const repeat=track.querySelector("[data-feedback-repeat]");
    if(!repeat||!track.firstElementChild)return;
    const distance=Math.abs(repeat.offsetLeft-track.firstElementChild.offsetLeft);
    if(distance<=0)return;

    // Keep subpixel progress even on browsers that round each scroll position.
    const rendered=Math.abs(feedback.scrollLeft);
    if(feedbackPosition===undefined||Math.abs(rendered-feedbackPosition)>2)feedbackPosition=rendered;
    feedbackPosition=(feedbackPosition+elapsed*.055)%distance;
    feedback.scrollLeft=feedbackPosition;
  });
  let dragStart;
  let didDrag=false;
  feedback.addEventListener("pointerdown",event=>{
    if(event.pointerType!=="mouse"||event.button!==0)return;
    dragStart={x:event.clientX,position:feedback.scrollLeft};
    didDrag=false;
  });
  feedback.addEventListener("pointermove",event=>{
    if(!dragStart)return;
    const distance=event.clientX-dragStart.x;
    if(!didDrag&&Math.abs(distance)<8)return;
    if(!didDrag)feedback.setPointerCapture(event.pointerId);
    didDrag=true;
    holdFeedback();
    feedback.scrollLeft=dragStart.position-distance;
  });
  for(const event of ["pointerup","pointercancel","pointerleave"]){
    feedback.addEventListener(event,()=>{dragStart=null;});
  }
  feedback.addEventListener("click",event=>{
    if(!didDrag)return;
    didDrag=false;
    event.preventDefault();
    event.stopPropagation();
  },true);

  document.getElementById("feedbackPrevious").addEventListener("click",holdFeedback);
  document.getElementById("feedbackNext").addEventListener("click",holdFeedback);
})();
