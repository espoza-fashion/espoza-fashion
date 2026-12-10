/* Clothing-only interactive carousels. Existing Supabase catalogue and product detail are reused. */
(function(){
"use strict";
const ID="espozaClothingRunway",ALLOWED=new Set(["dresses","sets","winter_sets","winter-sets","winter_dresses","winter-dresses","abayas","abaya"]);
const COPY={ar:{rail:"اختاري قطعتك",railLabel:"تشكيلة الملابس",previous:"السابق",next:"التالي",railSub:"تصفّحي الملابس قطعةً تلو الأخرى"},en:{rail:"Find your next piece",railLabel:"The Clothing Rail",previous:"Previous",next:"Next",railSub:"Browse the collection, one piece at a time"},he:{rail:"בחרי את הפריט שלך",railLabel:"קולקציית הבגדים",previous:"הקודם",next:"הבא",railSub:"דפדפי בקולקציה, פריט אחר פריט"}};
let root=null,signature="";
const lang=()=>{const value=typeof window.lang==="string"?window.lang:document.documentElement.lang;return COPY[value]?value:"ar"},t=()=>COPY[lang()];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slug=v=>String(v??"").trim().toLowerCase().replace(/\s+/g,"-");
function clothing(p){return [p?.category,...(Array.isArray(p?.categorySlugs)?p.categorySlugs:[])].map(slug).some(v=>ALLOWED.has(v)||/(dress|abaya|فساتين|فستان|اطقم|أطقم|عباية|عبايات|ملابس)/i.test(v))}
function list(){try{return typeof products!=="undefined"&&Array.isArray(products)?products.filter(p=>p&&p.active!==false&&clothing(p)&&Array.isArray(p.images)&&p.images.some(i=>i?.url&&!/placeholder/i.test(i.url))):[]}catch(_){return[]}}
function title(p){try{if(typeof productDisplayName==="function")return productDisplayName(p)}catch(_){}return lang()==="en"?(p.name_en||p.name):lang()==="he"?(p.name_he||p.name_en||p.name):p.name}
function price(p){try{if(typeof money==="function")return money(p.price)}catch(_){}return Number(p.price||0).toLocaleString("en-US")}
function image(p){const i=p.images.find(x=>x?.url&&!/placeholder/i.test(x.url))||p.images[0];try{if(typeof catalogPreviewUrl==="function")return catalogPreviewUrl(i.url)}catch(_){}return i.url}
function card(p){const name=title(p);return '<article class="cr-card cr-rail-card" role="button" tabindex="0" data-product-id="'+esc(p.id)+'" aria-label="'+esc(name)+'"><div class="cr-rail-image"><img src="'+esc(image(p))+'" alt="'+esc(name)+'" loading="lazy" decoding="async"></div><div class="cr-card-info"><span class="cr-card-name">'+esc(name)+'</span><bdi class="cr-card-price" dir="ltr">₪'+price(p)+'</bdi></div></article>'}
function markup(){const x=t();return '<section id="'+ID+'" hidden><section class="cr-block"><div class="cr-heading"><div><span class="cr-kicker">'+x.railLabel+' / <bdi>02</bdi></span><h3>'+x.rail+'</h3><p>'+x.railSub+'</p></div><div class="cr-controls"><button class="cr-arrow" data-scroll="rail" data-dir="-1" aria-label="'+x.previous+'">‹</button><button class="cr-arrow" data-scroll="rail" data-dir="1" aria-label="'+x.next+'">›</button></div></div><div class="cr-rail"><div class="cr-viewport" data-viewport="rail"><div class="cr-track" data-track="rail"></div></div></div></section></section>'}
function openItem(id){if(typeof window.openProduct==="function")window.openProduct(id)}
function render(){const items=list();if(!root){const catalog=document.getElementById("shopCatalogue");if(!catalog)return;catalog.insertAdjacentHTML("afterend",markup());root=document.getElementById(ID);root.addEventListener("click",event=>{const scroll=event.target.closest("[data-scroll]");if(scroll){const v=root.querySelector('[data-viewport="'+scroll.dataset.scroll+'"]');v?.scrollBy({left:Number(scroll.dataset.dir)*v.clientWidth*.78,behavior:"smooth"});return}const item=event.target.closest("[data-product-id]");if(item)openItem(item.dataset.productId)});root.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches(".cr-card")){e.preventDefault();openItem(e.target.dataset.productId)}})}
if(!items.length){root.hidden=true;signature="";return}root.hidden=false;const next=JSON.stringify([items.map(p=>[p.id,p.price,p.images?.[0]?.url]),lang()]);if(next===signature)return;signature=next;root.querySelector('[data-track="rail"]').innerHTML=items.slice(0,12).map(card).join("");localizeRail()}
function localizeRail(){
 const copy=t();
 root.querySelector(".cr-kicker").innerHTML=copy.railLabel+" / <bdi>02</bdi>";
 root.querySelector(".cr-heading h3").textContent=copy.rail;
 root.querySelector(".cr-heading p").textContent=copy.railSub;
 root.querySelector('[data-dir="-1"]').setAttribute("aria-label",copy.previous);
 root.querySelector('[data-dir="1"]').setAttribute("aria-label",copy.next);
}
function hook(name){const original=window[name];if(typeof original!=="function"||original.__crHook)return;const wrapped=function(...args){const result=original.apply(this,args);if(result&&typeof result.then==="function")return result.finally(()=>{signature="";render()});signature="";render();return result};wrapped.__crHook=true;window[name]=wrapped}
function init(){render();hook("refreshSupabaseProducts");hook("applyLanguage");hook("renderProducts")}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();