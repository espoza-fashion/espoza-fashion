const language=document.getElementById("language");
let locale=new URLSearchParams(location.search).get("lang");
try{locale=locale||localStorage.getItem("espoza_lang")}catch{}
language.value=["ar","en","he"].includes(locale)?locale:"ar";
document.documentElement.lang=language.value;
document.documentElement.dir=language.value==="en"?"ltr":"rtl";
const copy=(ar,en,he)=>({ar,en,he})[language.value];
document.title=copy("محادثة مع موظف","Talk to our team","שיחה עם נציג")+" | Espoza";
document.querySelector("#back span").textContent=copy("المتجر","Store","לחנות");
document.querySelector("h1").textContent=copy("أهلاً بكِ في إسبوزا","Welcome to Espoza","ברוכה הבאה לאספוזה");
document.getElementById("welcome").textContent=copy("من اختيار المقاس إلى متابعة طلبكِ، فريقنا هنا لمساعدتكِ.","From finding your size to following an order, our team is here to help.","מבחירת המידה ועד מעקב אחר ההזמנה, הצוות שלנו כאן בשבילך.");
document.querySelectorAll("header a").forEach(a=>a.href="../?lang="+language.value);
language.onchange=()=>{
 const draft=document.querySelector("#desk textarea");
 if(draft?.value&&!confirm(copy("تغيير اللغة سيغلق المسودة. متابعة؟","Discard the draft and change language?","למחוק את הטיוטה ולשנות שפה?"))){language.value=document.documentElement.lang;return}
 location.replace("?lang="+language.value);
};
const unavailable=()=>{const box=document.querySelector(".desk-loading p");if(box)box.textContent=copy("تعذّر الاتصال. تحققي من الإنترنت وأعيدي المحاولة.","Check your connection and try again.","בדקו את החיבור ונסו שוב.")};
setTimeout(unavailable,7000);
if(!window.supabase||!window.EspozaStoreConfig)unavailable();
const storeApi=supabase.createClient(EspozaStoreConfig.url,EspozaStoreConfig.key);
function getCustomerSupabase(){return storeApi}
let challengeLoad;
async function startGuest(c){
 if(!challengeLoad)challengeLoad=new Promise((resolve,reject)=>{
  const s=document.createElement("script");
  s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  const timeout=setTimeout(()=>{s.remove();challengeLoad=null;reject(Error())},15000);
  s.onload=()=>{clearTimeout(timeout);resolve()};
  s.onerror=()=>{clearTimeout(timeout);challengeLoad=null;reject(Error())};
  document.head.append(s);
 });
 await challengeLoad;
 const token=await new Promise((resolve,reject)=>{
  let widget;
  const timeout=setTimeout(()=>finish(null),90000);
  function finish(value){
   clearTimeout(timeout);
   if(widget!=null)turnstile.remove(widget);
   if(value)resolve(value);else reject(Error());
  }
  widget=turnstile.render("#challenge",{sitekey:"0x4AAAAAAGCADfK6n4v3hrrO",action:"guest_support",appearance:"interaction-only",callback:finish,"error-callback":()=>finish(null),"expired-callback":()=>finish(null)});
 });
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(c.secret));
 const proof=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,"0")).join("");
 const {data,error}=await c.api.functions.invoke("espoza-support-media",{body:{proof,token},headers:{"X-Guest-Start":"1"}});
 if(error||!data?.id)throw Error();
 c.target=data.id;
 try{sessionStorage.setItem("esp_guest_support",JSON.stringify([c.target,c.secret]))}catch{}
}
