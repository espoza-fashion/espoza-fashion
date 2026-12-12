
const ELARA_COPY = {
  ar: {
    assistantName:"مساعد إسبوزا الذكي",
    assistantLauncher:"تحدثي مع مساعد إسبوزا الذكي", assistantSubtitle:"مساعدتك الذكية في إسبوزا",
    assistantWelcome:"أهلًا بكِ في إسبوزا فاشن. أنا مساعد إسبوزا الذكي، مستشارتكِ للأناقة. ما المناسبة التي تختارين لها إطلالتكِ؟",
    assistantQuickSets:"استعرضي الأطقم", assistantQuickDresses:"ما الفساتين المتوفرة؟",
    assistantQuickSizes:"📏 ما المقاسات المتوفرة؟", assistantQuickDelivery:"🚚 كم تكلفة التوصيل؟",
    assistantPlaceholder:"اكتبي سؤالك...", assistantSend:"إرسال",
    assistantFoot:"مساعد إسبوزا الذكي · معلومات المنتجات والمتجر حسب البيانات المتاحة",
    assistantTyping:"جارٍ إعداد الرد…", assistantOffline:"الاتصال بالإنترنت غير متاح حاليًا. حاولي مرة ثانية.",
    assistantError:"تعذّر الحصول على إجابة الآن. حاولي مرة ثانية أو تواصلي معنا عبر واتساب.",
    assistantTimeout:"تأخر الرد. حاولي مرة ثانية."
  },
  en: {
    assistantName:"Espoza Smart Assistant",
    assistantLauncher:"Chat with the Espoza Smart Assistant", assistantSubtitle:"Your Espoza shopping assistant",
    assistantWelcome:"Hello! I'm the Espoza Smart Assistant. I can help you find the right piece and answer questions about products, sizes, colors, delivery and orders.",
    assistantQuickSets:"Available sets", assistantQuickDresses:"Available dresses",
    assistantQuickSizes:"📏 Available sizes", assistantQuickDelivery:"🚚 Delivery fees",
    assistantPlaceholder:"Ask about Espoza…", assistantSend:"Send",
    assistantFoot:"Espoza Smart Assistant · Store and product details are based on available information",
    assistantTyping:"Preparing your reply…", assistantOffline:"You appear to be offline. Please try again when connected.",
    assistantError:"I couldn't get an answer right now. Please try again or contact us on WhatsApp.",
    assistantTimeout:"The reply took too long. Please try again."
  },
  he: {
    assistantName:"העוזרת החכמה של Espoza",
    assistantLauncher:"שוחחי עם העוזרת החכמה של Espoza", assistantSubtitle:"עוזרת הקניות שלך ב-Espoza",
    assistantWelcome:"שלום! אני העוזרת החכמה של Espoza ✨ אשמח לעזור לך למצוא את הפריט המתאים ולענות על שאלות לגבי מוצרים, מידות, צבעים, משלוחים והזמנות.",
    assistantQuickSets:"אילו חליפות זמינות?", assistantQuickDresses:"אילו שמלות זמינות?",
    assistantQuickSizes:"📏 אילו מידות זמינות?", assistantQuickDelivery:"🚚 כמה עולה המשלוח?",
    assistantPlaceholder:"כתבי את שאלתך...", assistantSend:"שליחה",
    assistantFoot:"העוזרת החכמה של Espoza · פרטי החנות והמוצרים מבוססים על המידע הזמין",
    assistantTyping:"מכינה תשובה…", assistantOffline:"אין כרגע חיבור לאינטרנט. נסי שוב לאחר החיבור.",
    assistantError:"לא ניתן לקבל תשובה כרגע. נסי שוב או פני אלינו ב-WhatsApp.",
    assistantTimeout:"התגובה מתעכבת. נסי שוב."
  }
};
function elaraText(){ return Object.assign({}, t(), ELARA_COPY[lang] || ELARA_COPY.ar); }
const elaraFaqEntries = [];

let espozaIntelligenceState={};
let espozaIntelligenceModule;
const espozaAssistantHistory=[];
const privateAssistantInput=message=>/@|(?:[+＋]?\p{Nd}[\p{Nd} ().-]*){7,}|\bESPOZA\s*\p{Nd}+|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/iu.test(message);
function loadEspozaIntelligence(){
 espozaIntelligenceModule??=import('./intelligence/storefront.mjs?v=1').catch(error=>{
  espozaIntelligenceModule=null;
  throw error;
 });
 return espozaIntelligenceModule;
}
function applyAssistantLanguage(){
 const x=elaraText();
 const widget=document.getElementById("espozaAssistantWidget");
 if(widget){widget.dir=x.dir;widget.lang=lang;}
 const set=(id,value)=>{const el=document.getElementById(id);if(el&&value!=null)el.textContent=value;};
 document.getElementById("espozaAssistantLauncher")?.setAttribute("aria-label",x.assistantLauncher);
 set("espozaAssistantName",x.assistantName);
 set("espozaAssistantSubtitle",x.assistantSubtitle);
 set("espozaAssistantWelcome",x.assistantWelcome);
 set("elyraOnlineText",lang==="he"?"זמינה כעת":lang==="en"?"Online now":"متاحة الآن");
 set("elyraQuickSetsLabel",x.assistantQuickSets);
 set("elyraQuickDressesLabel",x.assistantQuickDresses);
 set("elyraQuickSizes",x.assistantQuickSizes);
 set("elyraQuickDelivery",x.assistantQuickDelivery);
 set("espozaAssistantInput",null);
 const input=document.getElementById("espozaAssistantInput");
 if(input){input.placeholder=x.assistantPlaceholder;input.setAttribute("aria-label",x.assistantPlaceholder);input.dir="auto";}
 set("espozaAssistantSend",x.assistantSend);
 set("espozaAssistantFoot",x.assistantFoot);
 const close=document.querySelector("#espozaAssistantPanel .elyra-close");
 if(close)close.setAttribute("aria-label",x.close);
 const panel=document.getElementById("espozaAssistantPanel");if(panel)panel.setAttribute("aria-label",x.assistantName);
 const quick=document.getElementById("espozaAssistantQuickQuestions");
 if(quick){
  const bind=(id,message)=>{const button=document.getElementById(id);if(button)button.onclick=()=>sendEspozaQuickQuestion(message);};
  bind("elyraQuickSets",lang==="he"?"אילו חליפות זמינות?":lang==="en"?"What sets are available?":"استعرضي الأطقم");
  bind("elyraQuickDresses",lang==="he"?"הציגי לי שמלות זמינות":lang==="en"?"Show me available dresses":"بدي أشوف الفساتين المتوفرة");
  bind("elyraQuickSizes",lang==="he"?"אילו מידות זמינות?":lang==="en"?"Which sizes are available?":"ما المقاسات المتوفرة؟");
  bind("elyraQuickDelivery",lang==="he"?"כמה עולה המשלוח?":lang==="en"?"How much is delivery?":"كم تكلفة التوصيل؟");
 }
 renderElaraFaqQuestions();
}
function renderElaraFaqQuestions(){
 const faq=document.getElementById("espozaAssistantFaq");
 if(!faq)return;
 const list=faq.querySelector("div");
 const entries=elaraFaqEntries.slice(0,15).map(row=>row?.[lang]).filter(item=>
  typeof item?.question==="string"&&item.question.trim()&&typeof item?.answer==="string"&&item.answer.trim());
 faq.hidden=!entries.length;
 faq.querySelector("summary").textContent=lang==="he"?"שאלות נפוצות":lang==="en"?"Frequently asked questions":"الأسئلة الشائعة";
 list.replaceChildren(...entries.map(({question,answer})=>{
  const button=document.createElement("button");
  button.type="button";
  button.dir="auto";
  button.textContent=question.slice(0,150);
  button.addEventListener("click",()=>{
   if(document.getElementById("espozaAssistantSend").disabled)return;
   showLocalElaraReply(question.slice(0,150),{answer:answer.slice(0,850)});
  });
  return button;
 }));
}
function appendElaraTrackingLink(bubble){
 const link=document.createElement("a");
 const url=new URL("track/",document.baseURI);
 url.searchParams.set("lang",lang);
 link.href=url.href;
 link.textContent=lang==="he"?"מעקב הזמנה":lang==="en"?"Track your order":"تتبّعي طلبك";
 bubble.append(document.createElement("br"),link);
}
function showLocalElaraReply(message,{answer,tracking,sizing}){
 addEspozaAssistantBubble("user",tracking?message.replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi,"…"):message);
 const bubble=addEspozaAssistantBubble("assistant",answer);
 if(tracking){appendElaraTrackingLink(bubble);return;}
 if(sizing)return;
 espozaAssistantHistory.push({role:"user",content:message},{role:"assistant",content:answer});
 if(espozaAssistantHistory.length>12)espozaAssistantHistory.splice(0,espozaAssistantHistory.length-12);
}
function verifiedElaraReply(message){
 const copy=(ar,en,he)=>lang==="he"?he:lang==="en"?en:ar;
 if(/تتبّ?ع|متابعة طلبي|وين طلبي|أين طلبي|מעקב|איפה ההזמנה|\b(?:track(?:ing)?(?: my| an| the)? order|order tracking|tracking code|where is my order)\b|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i.test(message)){
  return {tracking:true,answer:copy("أدخلي الرمز الموجود على الإيصال في صفحة التتبّع للاطّلاع على حالة طلبك وآخر تحديث.","Enter the code from your receipt on the tracking page to see your order status and its latest update.","הזיני את הקוד מהקבלה בעמוד המעקב כדי לראות את מצב ההזמנה ואת העדכון האחרון.")};
 }
 if(/كيف (?:ب?أطلب|اطلب|ب?قدم الطلب)|طريقة الطلب|איך (?:מזמינים|מבצעים הזמנה)|\bhow (?:do|can) i (?:order|place an order)\b/i.test(message)){
  return {answer:copy("اختاري القطعة والمقاس واللون وأضيفيها إلى السلة. أدخلي معلومات التوصيل وراجعي الطلب ورسوم التوصيل قبل التأكيد. يمكنكِ بعدها حفظ الإيصال ورمز التتبّع.","Choose an item, size and color and add it to your bag. Enter your delivery details and review the items and delivery fee before confirming. Then save your receipt and tracking code.","בחרי פריט, מידה וצבע והוסיפי לסל. הזיני פרטי משלוח ובדקי את הפריטים ואת דמי המשלוח לפני האישור. לאחר מכן תוכלי לשמור את הקבלה ואת קוד המעקב.")};
 }
 const normalize=value=>value.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{M}]/gu,"").replace(/\s+/g," ").trim();
 const question=normalize(message);
 if(/^(?:شو اسمك|ما اسمك|مين انتي|مين أنت|من أنت|من انت|مين انت)$/.test(question))return {answer:ELARA_COPY.ar.assistantWelcome};
 if(/^(?:who are you|what is your name|whats your name)$/.test(question))return {answer:ELARA_COPY.en.assistantWelcome};
 if(/^(?:איך קוראים לך|מה שמך|מי את)$/.test(question))return {answer:ELARA_COPY.he.assistantWelcome};
 const faq=elaraFaqEntries.slice(0,15).map(row=>row?.[lang]).find(item=>question&&typeof item?.question==="string"&&normalize(item.question)===question&&typeof item?.answer==="string"&&item.answer.trim());
 if(faq)return {answer:faq.answer.trim().slice(0,850)};
 const westernDigits=message.replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)%16));
 const weightText=westernDigits.match(/(?:^|[^\d])(\d{2,3}(?:[.,٫]\d+)?)\s*(?:كغ|كجم|كيلو|kg\b|ק["״]?ג|קילו)/i);
 if(!weightText||!Array.isArray(weightSizeGuide?.rows))return null;
 const weight=Number(weightText[1].replace(/[٫,]/g,"."));
 const row=weight>=Number(weightSizeGuide.minimum)?weightSizeGuide.rows.find(item=>weight<=Number(item?.upper)):null;
 const size=typeof row?.size==="string"?row.size.trim().slice(0,20):"";
 if(!size)return {sizing:true,answer:copy("الجدول لا يشمل هذا الوزن. قارني قياسات الصدر والخصر والأرداف والطول بجدول القطعة أو تواصلي معنا للمساعدة.","The size guide does not cover that weight. Compare your bust, waist, hip and height measurements with the item's size chart, or contact us for help.","מדריך המידות אינו מכסה את המשקל הזה. השווי את מידות החזה, המותניים, הירכיים והגובה לטבלת המוצר או פני אלינו לעזרה.")};
 const labels=weightGuideText();
 return {sizing:true,answer:labels.result+" "+size+". "+labels.caveat};
}
function submitElaraMessage(event){
 event.preventDefault();
 const input=document.getElementById("espozaAssistantInput");
 const message=input.value.trim();
 if(!message||document.getElementById("espozaAssistantSend").disabled)return;
 sendEspozaAssistant(event);
}
function toggleEspozaAssistant(force){
 const panel=document.getElementById("espozaAssistantPanel");
 const launcher=document.getElementById("espozaAssistantLauncher");
 const open=typeof force==="boolean"?force:panel.classList.contains("hidden");
 panel.classList.toggle("hidden",!open);
 launcher.setAttribute("aria-expanded",String(open));
 if(open)loadEspozaIntelligence().catch(()=>{});
 if(open)setTimeout(()=>document.getElementById("espozaAssistantInput")?.focus(),40);
}
function sendEspozaQuickQuestion(message){
 const input=document.getElementById("espozaAssistantInput");
 const form=document.getElementById("espozaAssistantForm");
 const quick=document.getElementById("espozaAssistantQuickQuestions");
 if(!input||!form||document.getElementById("espozaAssistantSend")?.disabled)return;
 input.value=message;
 if(quick)quick.remove();
 form.requestSubmit();
}
function addEspozaAssistantBubble(role,text){
 const box=document.getElementById("espozaAssistantMessages");
 const bubble=document.createElement("div");
 bubble.className="espoza-assistant-bubble "+(role==="user"?"user":"assistant");
 bubble.textContent=String(text||"");
 bubble.dir="auto";
 box.appendChild(bubble);
 box.scrollTop=box.scrollHeight;
 return bubble;
}
function storeItem(id){
 return products.find(item=>String(item.dbId||item.id)===String(id))||products.find(item=>String(item.id)===String(id));
}
function renderElyraRecommendedProducts(products){
 const box=document.getElementById("espozaAssistantMessages");
 if(!box||!Array.isArray(products)||!products.length)return;
 const group=document.createElement("div");group.className="espoza-assistant-products";
 products.slice(0,4).forEach((product)=>{
  const card=document.createElement("article");card.className="espoza-assistant-product-card";
  const images=Array.isArray(product.images)?product.images:[];
  const image=images.find((item)=>item&&item.url);
  if(image){try{const url=new URL(String(image.url),window.location.href);if(url.protocol==="https:"||url.protocol==="http:"){const img=document.createElement("img");img.src=url.href;img.alt=String(image.alt||product.name||"صورة المنتج");img.loading="lazy";img.decoding="async";card.appendChild(img);}}catch(_){}}
  const info=document.createElement("div");info.className="espoza-assistant-product-info";
  const name=document.createElement("div");name.className="espoza-assistant-product-name";name.textContent=productDisplayName(product)||t().product;info.appendChild(name);
  const price=document.createElement("div");price.className="espoza-assistant-product-price";price.textContent=t().priceLabel+": "+(product.price==null?"—":"₪"+String(product.price));
  if(product.old_price&&Number(product.old_price)>Number(product.price)){const old=document.createElement("span");old.className="espoza-assistant-product-old-price";old.textContent="₪"+String(product.old_price);price.appendChild(old);}
  info.appendChild(price);
  if(product.description_he||product.description_en||product.description){const desc=document.createElement("div");desc.className="espoza-assistant-product-detail";desc.textContent=String(lang==="he"?(product.description_he||t().desc):lang==="en"?(product.description_en||t().desc):(product.description||t().desc));info.appendChild(desc);}
  const colors=Array.isArray(product.colors)?product.colors:[];
  if(colors.length){const line=document.createElement("div");line.className="espoza-assistant-product-detail";const label=document.createElement("strong");label.textContent=t().colorsLabel+": ";line.appendChild(label);const chips=document.createElement("span");chips.className="espoza-assistant-product-colors";
   colors.forEach((color)=>{const chip=document.createElement("span");chip.className="espoza-assistant-product-color";if(color.hex&&/^#[0-9a-f]{3,8}$/i.test(String(color.hex))){const swatch=document.createElement("i");swatch.className="espoza-assistant-product-swatch";swatch.style.backgroundColor=String(color.hex);chip.appendChild(swatch);}chip.appendChild(document.createTextNode(lang==="he"?(color.name_he||productColorDisplayName(color.name)):lang==="en"?(color.name_en||productColorDisplayName(color.name)):String(color.name||"")));chips.appendChild(chip);});
   line.appendChild(chips);info.appendChild(line);}
  const sizes=Array.isArray(product.sizes)?product.sizes.filter(Boolean):[];
  if(sizes.length){const line=document.createElement("div");line.className="espoza-assistant-product-detail";line.textContent=t().sizesLabel+": "+sizes.join(lang==="he"?", ":"، ");info.appendChild(line);}
  if(product.id){
   const view=document.createElement("button");
   view.type="button";
   view.textContent=lang==="he"?"לפרטי הפריט":lang==="en"?"View details":"استكشفي القطعة";
   view.style.cssText="background:#251e1d;color:white;border:0;border-radius:20px;padding:8px 16px;margin-top:8px;font:inherit;cursor:pointer";
   view.onclick=()=>{
    const item=storeItem(product.id);
    if(!item){view.textContent=lang==="he"?"לא זמין":lang==="en"?"Unavailable":"غير متاحة حاليًا";return;}
    toggleEspozaAssistant(false);
    openProduct(item.id);
   };
   info.appendChild(view);
  }
  card.appendChild(info);group.appendChild(card);
 });
 box.appendChild(group);box.scrollTop=box.scrollHeight;
}
function setElyraTyping(bubble){
 bubble.textContent=elaraText().assistantTyping;
 bubble.setAttribute("aria-label",elaraText().assistantTyping);
 let dots=0;
 const timer=window.setInterval(()=>{if(!bubble.isConnected){window.clearInterval(timer);return;}dots=(dots+1)%4;bubble.textContent=elaraText().assistantTyping+".".repeat(dots);},450);
 return ()=>window.clearInterval(timer);
}
function appendIntelligenceLink(bubble,label,url){
 const link=document.createElement("a");
 link.href=url;
 link.textContent=label;
 link.target="_blank";
 link.rel="noopener noreferrer";
 bubble.append(document.createElement("br"),link);
}
async function displayIntelligenceReply(pending,result){
 const text=result.text.replace(/\nhttps:\/\/espoza-fashion\.pages\.dev\/track\/[^\s]*/g,'');
 pending.removeAttribute("aria-label");
 pending.textContent="";
 const words=text.match(/\S+\s*/gu)||[];
 const batch=Math.max(1,Math.ceil(words.length/22));
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)pending.textContent=text;
 else {
  for(let i=0;i<words.length;i+=batch){
   pending.append(words.slice(i,i+batch).join(""));
   await new Promise(resolve=>setTimeout(resolve,36));
  }
 }
 if(result.intent==="tracking")appendElaraTrackingLink(pending);
 for(const link of result.links||[])appendIntelligenceLink(pending,link.label,link.url);
 if(result.route){
  const destination=new URL("./?lang="+result.lang+result.route,document.baseURI);
  const label={ar:"افتحي الصفحة",en:"Open page",he:"פתיחת העמוד"}[result.lang];
  appendIntelligenceLink(pending,label,destination.href);
 }
 renderElyraRecommendedProducts(result.cards.map(card=>({
  id:card.id,name:card.name,price:card.price,old_price:card.previous,sizes:card.sizes,
  colors:card.colors.map(name=>({name})),images:card.image?[{url:card.image}]:[]
 })));
}
async function sendEspozaAssistant(event){
 event.preventDefault();
 const input=document.getElementById("espozaAssistantInput");
 const button=document.getElementById("espozaAssistantSend");
 const message=input.value.trim();
 if(!message||button.disabled)return;
 if(!navigator.onLine){addEspozaAssistantBubble("assistant",elaraText().assistantOffline);return;}
 const privateInput=privateAssistantInput(message);
 addEspozaAssistantBubble("user",privateInput?"…":message);
 const history=espozaAssistantHistory.slice(-6).filter(item=>!privateAssistantInput(item.content));
 input.value="";
 button.disabled=true;
 const pending=addEspozaAssistantBubble("assistant","");
 const stopTyping=setElyraTyping(pending);
 const controller=new AbortController();
 let timeout;
 let local;
 const minimum=new Promise(resolve=>setTimeout(resolve,2000));
 try{
  let engine;
  if(!privateInput){
   try{
    engine=await loadEspozaIntelligence();
    local=await engine.reply(message,espozaIntelligenceState);
   }catch(error){console.warn("Espoza Intelligence could not read store data",error);}
  }
  if(local?.intent==="about"&&/^(?:شو اسمك|ما اسمك|مين (?:انت|انتي)|who are you|what is your name|מי את|איך קוראים לך)[?!؟ .]*$/i.test(message.normalize("NFKC"))){
   local.text=ELARA_COPY[local.lang].assistantWelcome;
  }
  const verified=(!local||local.offline||local.unanswered||local.intent==="outside")?verifiedElaraReply(message):null;
  if(verified||privateInput||local&& !engine.mayUseProvider(message,local,espozaIntelligenceState)){
   await minimum;
   stopTyping();
   if(verified||privateInput){
    pending.removeAttribute("aria-label");
    pending.textContent=verified?.answer||(lang==="en"?"Please keep personal details out of the chat.":lang==="he"?"אין לשלוח פרטים אישיים בצ׳אט.":"خلي معلوماتك الشخصية برّا المحادثة حفاظًا على خصوصيتك.");
    if(verified?.tracking)appendElaraTrackingLink(pending);
   }else{
    espozaIntelligenceState=local.state;
    await displayIntelligenceReply(pending,local);
   }
   return;
  }
  if(engine&&!engine.mayUseProvider(message,local,espozaIntelligenceState)){
   await minimum;
   pending.removeAttribute("aria-label");
   pending.textContent=elaraText().assistantError;
   return;
  }
  timeout=setTimeout(()=>controller.abort(),30000);
  const requestAssistant=async(retry=false)=>{
   const token=await getEspozaTurnstileToken("elyra");
   if(typeof token!=="string"||token.length<10)throw new Error(elaraText().assistantError);
   const response=await fetch("https://opqbcfxqtmyebxsafeea.supabase.co/functions/v1/espoza-assistant",{
    method:"POST",signal:controller.signal,
    headers:{"apikey":CUSTOMER_SUPABASE_KEY,"Content-Type":"application/json"},
    body:JSON.stringify({message,history,language:/\p{Script=Hebrew}/u.test(message)?"he":/\p{Script=Arabic}/u.test(message)?"ar":/[a-z]{3}/i.test(message)?"en":lang,turnstileToken:token})
   });
   const data=await response.json().catch(()=>({}));
   if(response.status===403&&!retry&&/security|verification|אימות|تحقق|الأمني/i.test(String(data.error||""))){
    return requestAssistant(true);
   }
   if(!response.ok||!data.answer)throw new Error(data.error||"تعذّر الحصول على إجابة");
   return data;
  };
  const data=await requestAssistant();
  await minimum;
  stopTyping();
  pending.removeAttribute("aria-label");
  const storeOnly=lang==="en"?"Store information only":lang==="he"?"מידע החנות בלבד":"معلومات المتجر فقط";
  pending.textContent=data.mode==="faq"?storeOnly+" · "+data.answer:data.answer;
  if(data.action==="track_order")appendElaraTrackingLink(pending);
  if(Array.isArray(data.products)&&data.products.length)renderElyraRecommendedProducts(data.products);
  espozaAssistantHistory.push({role:"user",content:message},{role:"assistant",content:data.answer});
  if(espozaAssistantHistory.length>12)espozaAssistantHistory.splice(0,espozaAssistantHistory.length-12);
 }catch(error){
  await minimum;
  stopTyping();
  pending.removeAttribute("aria-label");
  if(local?.offline&&local.state.policyId){
   espozaIntelligenceState=local.state;
   await displayIntelligenceReply(pending,local);
  }else{
   pending.textContent=error.name==="AbortError"?elaraText().assistantTimeout:elaraText().assistantError;
   if(!privateInput)input.value=message;
  }
 }
 finally{clearTimeout(timeout);stopTyping();button.disabled=false;input.focus();}
}
applyAssistantLanguage();