
(() => {
  "use strict";
  const body=document.body;
  body.classList.add("espoza-christmas");
  const language=()=>document.documentElement.lang||"ar";
  const greetings={ar:"عيد ميلاد سعيد",en:"Merry Christmas",he:"חג מולד שמח"};
  const ribbon=document.createElement("div");
  ribbon.className="espoza-christmas-ribbon";
  ribbon.setAttribute("role","note");
  ribbon.textContent=greetings[language()]||greetings.ar;
  const header=document.querySelector("body > header");
  if(header&&!document.querySelector(".espoza-christmas-ribbon"))header.before(ribbon);
  const splashTag=document.getElementById("splashTag");
  if(splashTag)splashTag.textContent=greetings[language()]||greetings.ar;
  let timer=null,paused=false;
  const track=document.getElementById("slidesTrack");
  const hero=document.getElementById("hero");
  function stop(){if(timer){clearInterval(timer);timer=null;}}
  function start(){
    stop();
    if(!track||track.children.length<2||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    timer=setInterval(()=>{
      if(!paused&&!document.hidden&&typeof window.moveSlide==="function")window.moveSlide(1);
    },6500);
  }
  if(hero){
    hero.addEventListener("mouseenter",()=>{paused=true;});
    hero.addEventListener("mouseleave",()=>{paused=false;});
    hero.addEventListener("focusin",()=>{paused=true;});
    hero.addEventListener("focusout",()=>{paused=false;});
    let startX=0,startY=0;
    hero.addEventListener("touchstart",event=>{
      if(event.touches.length===1){startX=event.touches[0].clientX;startY=event.touches[0].clientY;}
    },{passive:true});
    hero.addEventListener("touchend",event=>{
      const touch=event.changedTouches[0];if(!touch||!track||track.children.length<2)return;
      const dx=touch.clientX-startX,dy=touch.clientY-startY;
      if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.2&&typeof window.moveSlide==="function")window.moveSlide(dx<0?1:-1);
    },{passive:true});
  }
  if(track&&"MutationObserver" in window)new MutationObserver(start).observe(track,{childList:true});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();else start();});
  window.addEventListener("pageshow",start);
  window.addEventListener("pagehide",stop);
  window.addEventListener("espoza:languagechange",()=>{
    const tag=document.getElementById("splashTag");if(tag)tag.textContent=greetings[language()]||greetings.ar;
    ribbon.textContent=greetings[language()]||greetings.ar;
  });
  start();
})();
