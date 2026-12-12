// Public GETs only. No user input in URLs, no cookies, redirects, script execution or form submission.
const SiteSearch=(()=>{
 const {norm,lang,blocked}=globalThis.EspozaIntelligenceEngine;
 const StorePolicies=globalThis.EspozaIntelligencePolicies;
 const paths={tracking:'/track/',labels:'/tracking-shared.js?v=4',store:'/'};
 const memory=new Map();
 function read(key){
  const hit=memory.get(key);
  if(hit&&Date.now()-hit.at<120000)return hit.value;
  const value=fetch(paths[key],{mode:'same-origin',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-cache',signal:AbortSignal.timeout(6500)})
   .then(async r=>{
    if(!r.ok)throw Error('Unavailable');
    const text=await r.text();
    if(text.length>1200000)throw Error('Too large');
    return text;
   }).catch(err=>{memory.delete(key);throw err});
  memory.set(key,{value,at:Date.now()});
  return value;
 }
 const index=l=>['ar','en','he'].indexOf(l);
 const choice=(l,...values)=>values[index(l)];
 // Only decode literal strings. Never import or evaluate downloaded code.
 function literal(raw,key,i=0){
  const re=new RegExp('(?:^|[\\s,{])'+key+':\\s*("(?:[^"\\\\]|\\\\.)*")','gm');
  const value=Array.from(raw.matchAll(re))[i]?.[1];
  return value?JSON.parse(value):'';
 }
 function parse(html){
  const t=document.createElement('template');
  t.innerHTML=html;
  return t.content;
 }
 async function tracking(a,q){
  const [html,js]=await Promise.all([read('tracking'),read('labels')]);
  const doc=parse(html),form=doc.querySelector('#trackOrderForm'),l=a.lang;
  const language=js.split('\n').filter(line=>line.trim().startsWith(l+':{')).join('\n');
  const get=key=>literal(language,key);
  const title=get('title'),button=get('find');
  const fields=Array.from(form.querySelectorAll('input[required],select')).map(el=>{
   const label={trackOrderCode:get('label'),trackPhone:get('phone'),trackPhoneCountry:get('country')}[el.id]||
    form.querySelector('label[for="'+CSS.escape(el.id)+'"]')?.textContent.trim();
   if(!label)throw Error('Unrecognized field');
   const options=Array.from(el.options||[]).map(opt=>opt.value).filter(x=>/^\+\d{1,4}$/.test(x));
   return label+(options.length?' ('+options.join(' / ')+')':'');
  });
  if(!title||!button||!fields.length||!form.querySelector('button[type=submit]'))throw Error('Incomplete form');
  const issue=/ما زبط|مش زابط|ما (?:ظهر|لقي|طلع)|غلط|مش لاق|not found|no match|לא נמצא|אין התאמה/.test(q);
  const lost=/ما معي|ضيعت|ضاع|فقدت|lost|איבדתי/.test(q);
  const prefix=lost?choice(l,'إذا ضاع الإيصال، احكي مع المتجر عالواتساب.','Lost the receipt? Contact the store on WhatsApp.','הקבלה אבדה? פני לחנות בוואטסאפ.'):issue?get('missing'):literal(language,'hint',1);
  if(!prefix)throw Error('Missing instructions');
  const end=choice(l,'اضغطي «'+button+'». خلي بياناتك بصفحة التتبّع بس، مش هون.','Tap “'+button+'”. Enter details on the tracking page only.','לחצי על ״'+button+'״. הזיני פרטים בעמוד המעקב בלבד.');
  const calling=/مفتاح|مقدمه|country code|קידומת/.test(q);
  const relevant=calling?fields.filter(x=>x.includes('+')):fields;
  return {...a,state:{...a.state,policyId:'track'},source:'tracking',text:[prefix,choice(l,'من الإيصال خدي الرمز، وبصفحة «','Use your receipt on “','היעזרי בקבלה בעמוד ״')+title+choice(l,'» عبّي','”','״'),...(relevant.length?relevant:fields).map((x,i)=>(i+1)+'. '+x),end].join('\n')};
 }
 const sections={
  login:['menuAccount','emailLabel','passwordLabel','login'],signup:['signup','passwordHint','signupSubmit'],
  reset:['emailLabel','forgotPassword','passwordHint','recoverySubmit'],verify:['resendConfirmation'],
  orders:['menuAccount','previousOrders'],profile:['profileName','profilePhone','profileAddress','saveProfile'],
  logout:['accountTitle','logout'],cart:['menuCart','cartSubtotal'],coupon:['menuCart','couponLabel','couponApply'],
  wishlist:['menuFavorites'],guest:['orderEmailLabel'],checkout:['orderEmailLabel']
 };
 function extractPolicy(raw,l){
  const items=Array.from(raw.matchAll(/policyItems:(\[.*?\n\])/gs))[index(l)];
  const rows=JSON.parse(items[1]);
  const payment=literal(raw,'paymentPolicyText',index(l));
  return rows.map(([code,title,body])=>[code,title,code==='08'?payment:body]).concat(rows.some(x=>x[0]==='08')?[]:[['08','',payment]]);
 }
 function evidence(a,text){
  if(!text)throw Error('Empty source');
  return {...a,source:'store',evidence:text};
 }
 const platforms={
  facebook:['Facebook',/فيس ?بوك|facebook|פייסבוק/],
  instagram:['Instagram',/انستا|انست[غجقك]رام|instagram|אינסטגרם/],
  snapchat:['Snapchat',/سناب|snap ?chat|סנאפצ/],
  tiktok:['TikTok',/تيك ?توك|tiktok|tik tok|טיקטוק|טיק טוק/]
 };
 function socialRequest(input,state){
  const q=norm(input);
  if(blocked.test(q)||/حسابي الشخصي|كيف (?:اعمل|افتح).*حساب|my personal|create .*account|החשבון הפרטי/.test(q))return null;
  const matches=Object.keys(platforms).filter(key=>platforms[key][1].test(q));
  const general=/السوشال|السوشيال|التواصل الاجتماعي|social (?:media|links)|רשתות ה?חברתיות/.test(q);
  const request=/اعطيني|عطيني|(?:ارسل|ابعت|ابعث|بعت) ?ل(?:ي|نا)|صفحه|رابط|لينك|حساب|وين|عندكم|تبعكم|صفحتكم|تابع|كيف الاقيك|link|account|profile|your|find you|handle|official|send me|give me|קישור|שלח|תני לי|חשבון|שלכם|איפה/.test(q);
  const bare=q.replace(/^(?:و|and )/,'').trim();
  if(general)return Object.keys(platforms);
  if(matches.length&&(request||state.topic==='social'&&q.split(' ').length<=5||/^(?:فيس ?بوك|انستا(?:غرام|جرام)?|سناب(?: شات)?|تيك ?توك|facebook|instagram|snapchat|tiktok|פייסבוק|אינסטגרם|סנאפצ ט|טיקטוק)$/.test(bare)))return matches;
  return null;
 }
 async function social(input,state,requested,settings){
  const l=lang(input,state.lang);
  let raw='';
  try{raw=await read('store')}catch{}
  const defaults=raw.match(/const STORE_DEFAULTS\s*=\s*\{[\s\S]*?social:\s*\{([^}]+)\}/)?.[1]||'';
  const links=[];
  for(const key of requested){
   const configured=settings?.find(x=>x.key===key)?.value;
   try{
    const url=new URL(configured||literal(defaults,key));
    if(url.protocol==='https:'&&[key+'.com','www.'+key+'.com'].includes(url.hostname)&&!url.username&&!url.password){
     const handle=['instagram','tiktok'].includes(key)?url.pathname.split('/').filter(Boolean)[0]?.replace(/^@/,''):'';
     links.push({label:platforms[key][0]+(handle?' · @'+handle:''),url:url.href});
    }
   }catch{}
  }
  const missing=requested.filter(key=>!links.some(link=>link.label.startsWith(platforms[key][0]))).map(key=>platforms[key][0]);
  const lines=[];
  if(links.length===1){
   const platform=links[0].label.split(' · ')[0];
   lines.push(choice(l,'تفضّلي، هاد رابط إسبوزا على '+platform+' ✨','Here’s Espoza’s official '+platform+' link ✨','הנה הקישור הרשמי של Espoza ב־'+platform+' ✨'));
  }else if(links.length)lines.push(choice(l,'تابعي إسبوزا على هالحسابات ✨','Follow Espoza on its official accounts ✨','עקבי אחרי Espoza בחשבונות הרשמיים ✨'));
  if(missing.length)lines.push(choice(l,'ما لقيت رابط موثّق لـ ','I couldn’t verify a link for ','לא נמצא קישור מאומת ל־')+missing.join(' · '));
  return {intent:'social',text:lines.join('\n'),links,source:links.length?'store':undefined,lang:l,cards:[],state:{...state,lang:l,topic:'social'}};
 }
 function searchPage(raw,a,q,d,baseline){
  const l=a.lang,i=index(l),topic=a.state.guide;
  const settings=Object.fromEntries((d?.store_settings||[]).map(row=>[row.key,row.value]));
  if(a.state.topic==='brand'&&/قص|حكاي|بدا|بلش|انطلق|2019|when|since|started|story|history|סיפור|מתי|התחיל/.test(q)){
   const content=settings['site_content_'+l];
   const story=content?.storyText||literal(raw,'storyText',i);
   if(story)return {...a,source:'store',route:'#story',text:story};
  }
  if(a.state.topic==='creator'){
   const credit=(l==='en'&&settings.site_credit)||settings['site_content_'+l]?.footerCredit||literal(raw,'footerCredit',i);
   if(!credit)throw Error('No credit');
   const name=credit.split(/created by /i)[1];
   if(!name)return evidence(a,credit);
   if(/(?:\bwhen\b|سنه|عام|ايمت|امتي|متي|מתי|שנה)/.test(q))return evidence(a,credit);
   return {...a,source:'store',text:choice(l,'حسب توقيع الموقع، صمّم الموقع وأنشأه ','The site credits its design and creation to ','לפי הקרדיט באתר, העיצוב והבנייה הם של ')+name+'.'};
  }
  const live=settings.store_policies?.[l];
  const content=settings['site_content_'+l];
  const base=extractPolicy(raw,l);
  const clauses=Array.isArray(content?.policyItems)?content.policyItems:base;
  const entries=clauses.map(([rawCode,title,body])=>{
   const code=String(rawCode).padStart(2,'0');
   const updated=Array.isArray(live)&&live.find(x=>String(x[0]).padStart(2,'0')===code);
   const text=code==='08'?content?.paymentPolicyText||base.find(x=>x[0]==='08')?.[2]||body:updated?.[2]||body;
   return [code,updated?.[1]||title,text];
  });
  const policy=StorePolicies.topics.find(t=>t.id===a.state.policyId);
  if(policy?.code){
   const clauses=policy.code.split('+').map(code=>entries.find(x=>x[0]===code)?.[2]);
   if(!clauses.every(Boolean))throw Error('Missing policy');
   const text=clauses.join('\n');
   // Site terms take precedence over cached examples. Fees and ETA come from live public settings.
   if(['fees','timing'].includes(policy.id)&&!a.offline)return evidence(a,text);
   if(!a.offline&&policy.code.split('+').every((code,n)=>baseline?.[l]?.[code]===clauses[n]))return evidence(a,text);
   return {...a,source:'store',text};
  }
  if(policy?.id==='overview')return {...a,source:'store',text:choice(l,'هاي عناوين السياسات بالموقع. عن أي بند بتحبّي تعرفي أكتر؟','Which of these store policies would you like to explore?','על איזה סעיף תרצי לדעת יותר?')+'\n'+entries.filter(x=>x[1]).map(x=>'• '+x[1]).join('\n')};
  if(topic==='checkout'||a.intent==='ordering'){
   const doc=parse(raw);
   const fields=Array.from(doc.querySelectorAll('#checkoutContactPane [required],#checkoutDeliveryPane [required]'),el=>doc.querySelector('label[for="'+CSS.escape(el.id)+'"]')?.textContent.trim());
   if(fields.length&&l==='ar')return evidence(a,'المطلوب بصفحة الطلب\n'+fields.join(' · '));
  }
  if(topic&&sections[topic]){
   const labels=sections[topic].map(key=>literal(raw,key,i)).filter(Boolean);
   if(labels.length){
    const path=labels.join(l==='en'?' → ':' ← ');
    if(['coupon','verify','profile','logout','orders','reset','signup','login','cart'].includes(topic)){
     const note=a.text.split(/(?:\. |。)/).slice(1).join('. ');
     const intro=choice(l,'من المتجر اتّبعي هالخطوات','In the store, follow these steps','באתר החנות, עברי לפי השלבים');
     if(topic==='login'||topic==='cart'||topic==='orders'||topic==='reset'||topic==='signup')return evidence(a,path);
     return {...a,source:'store',text:[intro,path,note].filter(Boolean).join('\n')};
    }
    return evidence(a,path);
   }
  }
  if(a.intent!=='outside')return a;
  // Search localized section titles and public interface strings for new phrasings.
  const tokens=[...new Set(norm(q).split(' ').filter(w=>w.length>2&&!/^(شو|علي|كيف|وين|عندكم|المتجر|الموقع|بالموقع|اسبوزا|store|espoza|the|what|how|אתר|חנות)$/.test(w)))];
  const rank=text=>{
   const words=new Set(norm(text).split(' '));
   return tokens.filter(w=>words.has(w)).length;
  };
  const candidates=entries.map(([code,title,body])=>({score:rank(title)*2+rank(body),text:body,code}));
  for(const [id,keys] of Object.entries(sections)){
   const parts=keys.map(key=>literal(raw,key,i)).filter(Boolean);
   candidates.push({score:rank(parts.join(' '))*2,text:parts.join(l==='en'?' → ':' ← '),id});
  }
  const best=candidates.sort((x,y)=>y.score-x.score)[0];
  if(best.score<Math.max(4,tokens.length)||!best.text)return a;
  return {...a,intent:best.id?'guide':'policy',route:best.id?sections[best.id].includes('menuAccount')?'#account':'':undefined,source:'store',text:best.text,state:{lang:l,guide:best.id}};
 }
 async function find(a,input,d,baseline){
  const q=norm(input);
  if(a.intent==='tracking'){
   try{return await tracking(a,q)}catch{
    return {...a,offline:true,text:choice(a.lang,'ما قدرت أقرأ صفحة التتبّع هلّق. افتحيها من الرابط وتأكّدي من المطلوب هناك.','I couldn’t check the tracking page. Open it below to see the current steps.','לא ניתן לקרוא את עמוד המעקב כרגע. פתחי אותו בקישור למטה.')};
   }
  }
  if(!['creator','brand'].includes(a.state.topic)&&!a.state.policyId&&!['guide','ordering','outside'].includes(a.intent))return a;
  if(a.intent==='outside'&&(blocked.test(q)||!/متجر|موقع|حساب|قطع|طلب|تسوق|توصيل|اسبوزا|espoza|store|shop|account|order|delivery|חנות|אתר|הזמנה|חשבון/.test(q)))return a;
  try{return searchPage(await read('store'),a,q,d,baseline)}
  catch{
   if(a.intent==='outside')return a;
   return {...a,offline:true,text:choice(a.lang,'ما قدرت أتأكّد من الصفحة حاليًا. هاد آخر شرح محفوظ.','Page unavailable. Showing saved guidance.','העמוד לא זמין. זהו ההסבר השמור.')+'\n'+a.text};
  }
 }
 return {find,socialRequest,social};
})();

globalThis.EspozaIntelligenceSearch=SiteSearch;
