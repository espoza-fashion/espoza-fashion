const $=id=>document.getElementById(id);
const local=['localhost','127.0.0.1'].includes(location.hostname);
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;e.dir='auto';return e};
const version=local&&localStorage.getItem('eiSelected');
const saved=version&&localStorage.getItem('eiModel:'+version);
const model=saved?Promise.resolve(JSON.parse(saved)):fetch('model.json',{cache:'no-store'}).then(r=>r.json());
const active=()=>local?JSON.parse(localStorage.getItem('eiApproved')||'null'):null;
let data,last=0,inflight;
async function refresh(){
 if(data&&Date.now()-last<60000)return data;
 if(!inflight)inflight=snapshot().then(d=>{data=d;last=Date.now();return d}).finally(()=>{inflight=null});
 return inflight;
}
async function run(q,state={},test=false){
 const m=await model;
 const config=active()||m.approved;
 if(!test&&config.enabled===false)throw Error('disabled');
 const socials=SiteSearch.socialRequest(q,state);
 if(socials){
  const current=await refresh().catch(()=>null);
  return SiteSearch.social(q,state,socials,current?.store_settings);
 }
 const history=historyReply(q,state);
 if(history&&!(config.facts||[]).some(([question])=>norm(question)===norm(q)))return SiteSearch.find(history,q,(await refresh().catch(()=>null)));
 const empty={products:[],product_sizes:[],product_colors:[],product_images:[],product_variant_inventory:[],delivery_areas:[],coupons:[],store_settings:[]};
 const draft=answer(q,m,empty,state,config);
 if(['tracking','guide','ordering'].includes(draft.intent))return SiteSearch.find(draft,q);
 let catalog;
 try{catalog=await refresh()}catch(error){
  // Never reuse stale pricing, inventory, or delivery estimates.
  if(!draft.state.policyId)throw error;
  const warning={ar:'ما قدرت أتأكد من آخر تحديث. هاد ملخّص السياسة المحفوظة.',en:'I couldn’t check for updates. This is the saved policy.',he:'לא ניתן לבדוק עדכונים. זהו נוסח המדיניות השמור.'};
  draft.text=warning[draft.lang]+'\n'+draft.text;
  return SiteSearch.find({...draft,offline:true},q);
 }
 return SiteSearch.find(answer(q,m,catalog,state,config),q,catalog,m.policies);
}
function present(a){
 const labels={
  policy:["📋","سياسات المتجر","Store policies","מדיניות החנות"],
  catalog:['✨','مختارات إسبوزا','Espoza selection','הבחירות של Espoza'],
  delivery:['🚚','التوصيل','Delivery','משלוחים'],
  payment:['💳','طرق الدفع','Payment','תשלום'],
  exchange:['🔄','استبدال القطع','Exchanges','החלפות'],
  return:['📦','سياسة الإرجاع','Returns','החזרות'],
  contact:['💬','تواصلي معنا','Get in touch','יצירת קשר'],
  offers:['🏷️','العروض الحالية','Current offers','מבצעים'],
  cancel:['📝','إلغاء الطلب','Cancellation','ביטול הזמנה'],
  tracking:['📦','تتبّع طلبكِ','Track your order','מעקב הזמנה'],
  ordering:['🛍️','خطوات الشراء','How to order','איך מזמינים'],
  privacy:['🔒','الخصوصية','Privacy','פרטיות'],
  about:['✨','عن إسبوزا','About Espoza','על Espoza']
 };
 const label=labels[a.intent];
 if(!label)return a.text;
 const i={ar:1,en:2,he:3}[a.lang];
 const title=a.intent==='catalog'&&!a.cards.length?['','مستشارتكِ للأناقة','Style advice','ייעוץ סטייל'][i]:label[i];
 return label[0]+'  '+title+'\n\n'+a.text;
}
function destination(a){
 const base='https://espoza-fashion.pages.dev/';
 const policy={policy:'all',delivery:'delivery',exchange:'exchange',return:'returns',payment:'payment',privacy:'privacy',cancel:'cancellation'}[a.intent];
 if(a.intent==='social')return;
 const target=a.intent==='tracking'?'track/?lang='+a.lang:
  policy?'?policy='+policy+'&lang='+a.lang:a.intent==='guide'||a.source==='store'?'?lang='+a.lang+(a.route||''):null;
 if(!target)return;
 const names=a.intent==='tracking'?['تتبّع طلبي','Track my order','מעקב הזמנה']:policy?['اقرئي السياسة','Read policy','למדיניות']:
  a.route==='#account'?['حسابي','My account','החשבון שלי']:['افتحي المتجر','Open store','לחנות'];
 const link=node('a',names[['ar','en','he'].indexOf(a.lang)]+' ↗','destination');
 link.href=base+target;link.target='_blank';link.rel='noopener noreferrer';
 return link;
}
function render(parent,a){
 const response=node('div',present(a).split('\nhttps://espoza-fashion.pages.dev/track/')[0],'bubble answer');response.dir=a.lang==='en'?'ltr':'rtl';parent.append(response);
 if(a.evidence){
  const section=node('details','', 'evidence');
  section.append(node('summary',{ar:'من صفحة المتجر',en:'From the store page',he:'מתוך אתר החנות'}[a.lang]),node('div',a.evidence));
  response.append(section);
 }
 const actions=node('div','','answer-actions');
 for(const item of a.links||[]){
  const link=node('a',item.label+' ↗','destination');
  link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';
  actions.append(link);
 }
 const link=destination(a);if(link)actions.append(link);
 if(actions.childElementCount)response.append(actions);
 const grid=node('div','','grid');
 const labels={ar:['المقاسات','الألوان','استكشفي القطعة'],en:['Sizes','Colours','View item'],he:['מידות','צבעים','לפריט']}[a.lang];
 for(const c of a.cards){
  const card=node('article');
  if(c.image){
   const url=new URL(c.image,'https://espoza-fashion.pages.dev');
   if(url.protocol==='https:'&&['raw.githubusercontent.com','espoza-fashion.pages.dev','opqbcfxqtmyebxsafeea.supabase.co'].includes(url.hostname)){
    const img=node('img');img.alt=c.name;img.loading='lazy';img.referrerPolicy='no-referrer';img.src=url;card.append(img);
   }
  }
  card.append(node('strong',c.name+' · ₪'+c.price));
  if(c.previous)card.append(node('del','₪'+c.previous));
  if(c.total!=null)card.append(node('div',({ar:'مع التوصيل',en:'With delivery',he:'כולל משלוח'})[a.lang]+' · ₪'+c.total,'total'));
  for(const [i,list] of [c.sizes,c.colors].entries())if(list.length)card.append(node('div',labels[i]+' · '+list.join(a.lang==='ar'?'، ':', ')));
  const link=node('a',labels[2]);link.href=c.url;link.target='_blank';link.rel='noopener noreferrer';card.append(link);grid.append(card);
 }
 parent.append(grid);
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function follow(el){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 el.scrollIntoView({block:'nearest',behavior:reduced?'instant':'smooth'});
}
async function reveal(parent,a){
 const fragment=document.createDocumentFragment();
 render(fragment,a);
 const [bubble,grid]=fragment.children;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){
  parent.append(fragment);follow(bubble);return;
 }
 const section=bubble.querySelector('details');section?.remove();
 const action=bubble.querySelector('.answer-actions');action?.remove();
 const words=bubble.textContent.match(/\S+\s*/gu)||[];
 bubble.replaceChildren();
 bubble.classList.add('reply');bubble.setAttribute('aria-busy','true');
 parent.append(bubble);
 const batch=Math.max(1,Math.ceil(words.length/35));
 for(let i=0;i<words.length;i+=batch){
  const part=node('span',words.slice(i,i+batch).join(''),'phrase');
  part.removeAttribute('dir');bubble.append(part);
  if(i===0||i%(batch*5)===0)follow(bubble);
  await delay(65);
 }
 if(section)bubble.append(section);
 if(action)bubble.append(action);
 bubble.removeAttribute('aria-busy');follow(bubble);
 const cards=[...grid.children];grid.replaceChildren();
 if(cards.length){
  parent.append(grid);
  for(const [i,card] of cards.entries()){
   card.classList.add('arrive');grid.append(card);
   if(i===0)follow(card);
   await delay(155);
  }
 }
}
function review(q){
 if(!local||/@|https?:|\d{4}|[+]|(?:اسم[ي]|هاتف|عنواني|my name|address|שמי|כתובת)/i.test(q))return;
 if(!confirm('هل راجعتِ النص وتأكدتِ أنه سؤال تجريبي بلا بيانات شخصية وترغبين بإرساله لقائمة المراجعة المحلية؟'))return;
 const pending=JSON.parse(localStorage.eiPending||'[]');
 localStorage.eiPending=JSON.stringify([...new Set([...pending,q])].slice(-100));
}
if($('ask')){
 $('admin').hidden=!local;
 const box=$('messages'),form=$('ask'),input=form.querySelector('input');
 let state={};
 function reset(){
  state={};box.replaceChildren(node('div','أهلًا بكِ في Espoza. اختاري سؤالًا أو اكتبيه بالعربية أو الإنجليزية أو العبرية.','bubble'));
  for(const q of ['كيف بتتبّع طلبي؟','كيف بفوت عحسابي؟','شو سياسات المحل؟','ولو ما زبط المقاس؟','متى انعملت الصفحة؟','فستان حتى ٣٠٠','What is your exchange policy?','כמה עולה משלוח?']){
   const b=node('button',q,'option');b.onclick=()=>{input.value=q;form.requestSubmit()};box.append(b);
  }
 }
 reset();$('reset').onclick=reset;
 model.then(m=>{$('status').textContent='Espoza Intelligence · محرك محلي · البحث عند الطلب'});
 form.onsubmit=async e=>{
  e.preventDefault();const q=input.value.trim();if(!q||$('reset').disabled)return;
  $('reset').disabled=form.querySelector('button').disabled=true;
  const user=node('div',q,'bubble user');box.append(user);input.value='';$('status').textContent='جارٍ التحقق…';
  const dots=node('div','','bubble typing');
  dots.setAttribute('role','status');dots.setAttribute('aria-label','Espoza Intelligence …');
  dots.append(node('i'),node('i'),node('i'));box.append(dots);follow(dots);
  try{
   // Start retrieval immediately. Keep the indicator while slow reads finish.
   const [result]=await Promise.allSettled([run(q,state),delay(2000)]);
   dots.remove();
   if(result.status==='rejected')throw result.reason;
   const a=result.value;state=a.state;await reveal(box,a);
   $('status').textContent=a.offline?'تعذّر تحديث بعض المعلومات':a.source?'المصدر · '+(a.source==='tracking'?'صفحة التتبّع':'موقع إسبوزا'):a.intent==='guide'?'دليل المتجر':a.state.topic?'Espoza Fashion':('آخر قراءة للكتالوج · '+new Date(last).toLocaleTimeString());
   if(local){const b=node('button','مراجعة السؤال','option');b.onclick=()=>review(q);box.append(b)}
  }catch(err){
   $('status').textContent=err.message==='disabled'?'المساعد متوقف':'تعذّرت قراءة البيانات · Data unavailable · המידע לא זמין';input.value=q;
  }finally{$('reset').disabled=form.querySelector('button').disabled=false;dots.remove()}
 };
}
