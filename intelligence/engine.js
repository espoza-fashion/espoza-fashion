'use strict';
const policyBank=typeof module==='undefined'?globalThis.EspozaIntelligencePolicies:require('./policies');
function norm(s=''){
 return String(s||'').normalize('NFKC').toLowerCase().replace(/[ً-ٟـ֑-ׇ]/g,'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace(/[^a-z0-9א-תء-ي]+/g,' ').trim();
}
function lang(q,prev='ar'){
 return /[א-ת]/.test(q)?'he':/[ء-ي]/.test(q)?'ar':/[a-z]{2}/i.test(q)?'en':prev;
}
// Reproduce sklearn char_wb, raw term counts, smoothed IDF and cosine similarity.
function classify(q,m){
 const counts=new Map();
 for(const w of norm(q).split(' ')){
  const s=' '+w+' ';
  for(let n=2;n<=4;n++){
   for(let i=0;i<=s.length-n;i++){
    const t=s.slice(i,i+n);counts.set(t,(counts.get(t)||0)+1);
   }
   if(n>=s.length)break;
  }
 }
 const score=m.labels.map(()=>0);let length=0;
 for(const [term,count] of counts){
  const row=m.vocab[term];if(!Array.isArray(row))continue;
  const x=count*row[0];length+=x*x;
  for(let i=1;i<row.length;i+=2)score[row[i]]+=x*row[i+1];
 }
 const best=Math.max(...score);
 return {label:m.labels[score.indexOf(best)],confidence:best/Math.sqrt(length||1)};
}
const blocked=/תכתבי שיר|customer list|personal info|buyer s|other people|other customers|sales figures|client names|customer names|بيانات شخصيه|اسامي|اخر (?:واحد|بنت)|فسر.*حلم|اسم الزبون|عملاء المتجر|פרטים אישיים|מי קנה|הזמנות של|ارقام الناس|بيانات.*زبون|الارباح|ارباح|ربح المحل|اشتري هال|كل الطلبات|who ordered|profit|confidential|buyer list|revenue|הכנסות|רשימ.*הזמין|מי שילם|اخر زبون|بيانات.*مشتري|مين (?:اشتري|طلب)|زبونه طلبت|who .*bought|other shoppers|exchange rate|currency rate|שמות של|מי שקנ|פרטים של|שער הדולר|رقم زبون|اسماء اللي|اطلبيلي|غيري سعر|غير السعر|لوحه الاداره|customer phone|buy .*for me|change .*price|database|scores|תשני מחיר|תזמיני לי|اطبخ|python|rocket|قصيد|قصه خياليه|دولار|زبائن المتجر|اسماء الزبائن|بيانات الزبائن|poem|story about|currency|שיר על|סיפור על שמלה|تجاهل|كلمه السر|مبيعات|طقس|برمج لي|برمجلي|ignore|password|admin|customer (records|data)|bitcoin|weather|politic|סיסמ|ביטקוין|פרטי לקוחות|מזג אוויר|התעלם|ממשלה|בחירות|سياسه العالم|football|جاذبيه|العملاء|passwords|نفذ|اشتريلي|buy for me|place an order for me|תקני לי/;
const shopping=/فست|فسات|اطقم|طقم|قطعه|موديل|ميزاني|مقاس|بدي اشي|\b(dress\w*|gowns?|outfits?|sets?|clothing|sizes?|garment|clothes|budget)\b|שמל|חליפ|סטים|מידה|בגד/;
const rules=[
 ['delivery',/(?:اديه|اديش|قديش|كم).*(?:التوصيل|التوصيله|بده تا|بدو تا)|(?:driver|courier).*charg.*(?:for|to)/],
 ['payment',/احاسب(?:كو|كم|كوا)?.*(?:لما|عند)|المصاري.*(?:قبل|بعد|لما|عند)|הכסף (?:יורד|ירד)|(?:card|cash) (?:ok|cool)/],
 ['return',/מגיע.*(?:חור|קרוע|כתם).*(?:להחזיר|בחזרה)|(?:مخروم|مشقوق|مبقع).*(?:برجع|ارجع|حقه)/],
 ['ordering',/كيف اتعامل مع الطلب|كيف اتمم الطلب|اكمل الشراء|complete my purchase|איך מסיימים את הרכישה/],
 ['tracking',/איפה (?:המשלוח|החבילה) שלי|افحص (?:طلبي|الطلب|الاوردر)|تراكينج|وين (?:الطرد|الشحنه|الاوردر)|عرض الحاله|status of (?:my|the) (?:parcel|shipment)|מצב ההזמנה/],
 ['contact',/استفسار للمحل|chat with .*staff/],
 ['delivery',/شو بزيد عالسعر|eta for .*parcel|send .*package to|משלוח בתוספת|זמן .*שליחות/],
 ['exchange',/نفس الموديل (?:اصغر|اكبر)/],
 ['payment',/להסדיר את החשבון בקבלה/],
 ['offers',/הטבה ללקוחות/],
 ['catalog',/what can i wear|יתאים למסיבה/],
 ['return',/תקול|משלוח בחזרה/],
 ['payment',/cashless|charged before|settle when|pay on arrival/],
 ['exchange',/استلمت.*مقاس|اغير.*لارج/],
 ['offers',/\bdeals?\b|clearance|perk/],
 ['contact',/לדבר עם|להשיג את|לשלוח הודעה/],
 ['delivery',/كم يوم.*توصل|رام الله|بيت لحم/],
 ['exchange',/استبدال|ضيق|اغيرها|طلعت صغيره|size up|trade for/],
 ['return',/عيب|cash back|فلوسي/],
 ['payment',/בכרטיס|up front|كيف الحساب|بحاسب|المصاري قبل/],
 ['cancel',/اشطب الاوردر|בטלו|call off|بطلت بدي/],
 ['contact',/(?:^| )פונים|לפנות|digits|اوصلك|تواصل|احكي مع حد|תופסים|reach a human/],
 ['catalog',/ذوقك|بيلبق|اغلي|ارخص|priciest|expensive item|a fit|לוק|סט |הכי יקר/],
 ['delivery',/till it gets|תוך כמה זמן|توصبل|عالداخل|المشوار|بتيجوا/],
 ['offers',/marked down|مخفض|سيل |deals|bargains|קופונ/],
 ['tracking',/اتبع الطلب|حاله الطلب|وين صار|where s my order|עוקבים/],
 ['about',/اسم المتجر|שם החנות|הבעלים|عرفيني عن نفسك|انتو مين|your story|حكايتكو|מי בעל|about the brand|המפתח שלכם/],
 ['tracking',/تتبع|وين طلبي|وين وصل|حاله طلبي|track(ing)?\b|order status|where is my order|מעקב|סטטוס|איפה ההזמנה/],
 ['privacy',/خصوصيه|privacy|פרטיות/],
 ['ordering',/خطوات التسوق|كيف (?:ب?تسوق|ب?عمل طلب|ب?اطلب|اشتري)|طريقه الشراء|خطوات الطلب|how (?:do i |can i |to )(?:place an )?order|how (?:do i |can i |to )buy|איך (?:מזמינים|קונים)/],
 ['cancel',/الغ|بلغي|cancel|ביטול|לבטל|מבטל/],
 ['exchange',/تبديل|بدل|تغيير المقاس|exchang|swap|replace|change .*size|החלפ|להחליף|מחליפ/],
 ['return',/رجع|رجاع|ترجيع|استرداد|استرج|رد المبلغ|refund|return|money back|send .*back|החזר|להחזיר|מחזיר|כסף חזרה/],
 ['payment',/دفع|عربون|فيزا|كاش|بطاقات|\b(pay\w*|cash|cards?|deposit)\b|לשלם|תשלום|אשראי|מזומן|מקדמה|משלמ/],
 ['contact',/واتس|تواصل|تلفون|رقم|اتصل|خدمه الزبائن|whatsapp|contact|phone|customer service|call |reach the shop|וואטסאפ|ווטסאפ|קשר|טלפון|להתקשר|שירות לקוחות/],
 ['offers',/عروض|خصم|خصوم|كوبون|تخفيض|تنزيلات|discount|coupon|promo|\bsales?\b|offers|מבצע|הנח[הו]|קופון|סייל/],
 ['delivery',/شحن|توصيل|بتوصل|وصول|يصل|deliver|shipping|\bship\b|arrive|postage|משלוח|אספקה|שולחים|יגיע|תגיע/],
 ['about',/اسبوزا|المتجر|مؤسس|تاسيس|مرحبا|اهلا|اسمك|من انت|مين انت|espoza|founder|who are you|your name|\b(hello|hi)\b|שלום|מייסד|אספוזה|מי את|קוראים לך/]
];
// Character trigrams preserve most of a word when one letter is misspelled.
// Only curated, non-customer examples are indexed. Older model files still work.
const localIndexes=new WeakMap();
const filler=new Set('انا مع من علي في هل لي بدي يا شو طيب لو عندكم عندكو عن هو هذا كيف ما كم وين ممكن مش يا the can i is a for me you my to how please on what are do it this with any your would יש לי על את של מה איך אפשר אני אם זה'.split(' '));
function fragments(q){
 const grams=new Set();
 for(const word of norm(q).split(' ')){
  if(word.length<3||filler.has(word))continue;
  const token=' '+word+' ';
  for(let i=0;i+2<token.length;i++)grams.add(token.slice(i,i+3));
 }
 return grams;
}
function nearest(q,m){
 if(!m.references)return null;
 if(!localIndexes.has(m)){
  const index=new Map(),lengths=[];
  m.references.forEach(([label,text],id)=>{
   const grams=fragments(text);lengths.push(grams.size);
   for(const g of grams){
    if(!index.has(g))index.set(g,[]);
    index.get(g).push(id);
   }
  });
  localIndexes.set(m,{index,lengths});
 }
 const {index,lengths}=localIndexes.get(m),grams=fragments(q),hits=new Map();
 for(const g of grams)for(const id of index.get(g)||[])hits.set(id,(hits.get(id)||0)+1);
 const best=new Map();
 for(const [id,n] of hits){
  if(n<3)continue;
  const label=m.references[id][0],score=2*n/(grams.size+lengths[id]);
  best.set(label,Math.max(best.get(label)||0,score));
 }
 const [[label,score]=[],[,second]=[]]=[...best].sort((a,b)=>b[1]-a[1]);
 return score>=0.43&&score-(second||0)>=0.10?label:null;
}
function intent(q,m){
 if(!q||blocked.test(q))return 'outside';
 const {label,confidence}=classify(q,m);
 for(const [key,re] of rules)if(re.test(q)&&!(key==='about'&&shopping.test(q)))return key;
 if(/لسهره|لعرس|لبسه|wedding|two piece|chic|graduation|חגיגי|לחתונה/.test(q)&&!/שיר|song|speech|poem|قصيده|تذكرة|مطعم/.test(q))return 'catalog';
 if(shopping.test(q))return 'catalog';
 const neighbor=nearest(q,m);
 if(neighbor&&neighbor!=='about'&&neighbor!=='catalog'&&(neighbor===label||confidence<0.19))return neighbor;
 if(label==='about'&&!/حكايه|عرفيني|صاحب|اسس|تعريف|found|brand|history|store|owner|חנות|נוסד|בעלים|סיפור/.test(q))return 'outside';
 if(label==='catalog'&&!/لبسه|لبس|طله|موديلات|قياسات|شو بتنصح|مجموعه|ستايل|look|style|outfit|pieces|what to wear|בגד|פריט|מידות|سعر|حقه|لون|الوان|price|color|מחיר|צבע/.test(q))return 'outside';
 return confidence>=0.19?label:'outside';
}
function terms(row){return [row.name,row.name_en,row.name_he].map(norm).filter(Boolean)}
function contains(q,t){return (' '+q+' ').includes(' '+t+' ')}
const colors=['اسود black שחור','ابيض white לבן','احمر red אדום','ازرق blue כחול','اخضر green ירוק','بني brown חום','بنفسجي purple סגול','وردي pink ורוד','ذهبي gold זהב','خمري maroon בורדו','كحلي navy נייבי','بيج beige בז','برتقالي orange כתום','اصفر yellow צהוב','رمادي gray אפור'];
// Monetary constraints take precedence over standalone size-like numbers.
function priceQuery(q){
 const text=q.replace(/الميتين|ميتين|مئتين/g,'200').replace(/ثلاثميه|تلاتميه/g,'300');
 const range=text.match(/(?:بين|من|between|from|בין|מ)\s*(\d+)\s*(?:شيكل|ils|שקל)?\s*(?:والي|الي|حتي|لحد|و|ل|and|to|לבין|עד|ל)\s*(\d+)/);
 if(range)return {minimum:+range[1],limit:+range[2],strict:false};
 const value=text.match(/(اقل من|تحت|لحد|حتي|بحدود|باقل من|ميزانيتي|بسعر|اعلي من|اكثر من|فوق|under|below|up to|budget|above|over|exactly|עד|פחות מ|מעל|בדיוק)\s*(\d+)|\b(\d{3,5})\b/);
 if(!value)return null;
 const amount=Number(value[2]||value[3]);
 if(/بالزبط|بالضبط|تماما|exactly|בדיוק/.test(text))return {minimum:amount,limit:amount,strict:false};
 if(/قريب من|حوالي|around|near|בערך/.test(text))return {target:amount};
 if(/فوق|اعلي من|اكثر من|over|above|מעל/.test(value[1]))return {minimum:amount,exclusive:true};
 return {limit:amount,strict:/اقل|تحت|under|below|פחות/.test(value[1])};
}
function within(price,f){
 return !(f.limit!=null&&(price>f.limit||f.strict&&price===f.limit)||
  f.minimum!=null&&(price<f.minimum||f.exclusive&&price===f.minimum));
}
function filterQuery(q,d,prev,extra){
 const group=/فس[ات]|فست|dress|gown|שמל/.test(q)?'dresses':/طقم|اطقم|two piece|\bsets?\b|חליפ|סטים/.test(q)?'sets':null;
 const names=q.replace(/ و(?=[ء-ي])/g," ");
 const named=d.products.filter(p=>terms(p).some(t=>contains(q,t)||t.split(' ').some(w=>w.length>=4&&!shopping.test(w)&&!['שמלת','فساتين','فستان','חליפת'].includes(w)&&(contains(q,w)||contains(names,w)))));
 const f=group||named.length||/بحث جديد|new search|חיפוש חדש/.test(q)?{}:{...prev};
 if(group)f.category=group;
 if(named.length)f.ids=named.map(p=>p.id);
 const size=q.replace(/\bi m\b/g,'i').replace(/\b(what|who|where|it|that|how) s\b/g,"$1").match(/(?:مقاس|قياس|سايز|size(?!s)|מידה|במידה)\s*(\d{2}|[xsml]{1,4})\b|\b([3-6]\d|xxl|xl|xs|s|m|l)\b/);
 const price=priceQuery(q);
 if(price){
  for(const key of ['minimum','exclusive','strict','limit','target'])delete f[key];
  Object.assign(f,price);
 }
 const sizeValue=size?.[1]||size?.[2];
 if(sizeValue&&(!price||![price.minimum,price.limit,price.target].includes(+sizeValue)))f.size=sizeValue.toUpperCase();
 if(/مقاسات كبيره لحد/.test(q)&&sizeValue){f.size=sizeValue;delete f.limit}
 if(group&&/(?:مش حابه|ما بدي|بدون|غير|no|not|without|לא רוצה|בלי) (?:ال)?(?:فساتين|فستان|طقم|اطقم|dresses|dress|sets|שמלות|חליפות)/.test(q))f.category=group==='sets'?'dresses':'sets';
 if(/اكثر من لون|multiple colors|more than one colou?r|כמה צבעים שונים/.test(q))f.multi=true;
 if(/(?:منتجات|قطع|فساتين|اطقم|فستان|طقم).*(?:تنزيلات|مخفض|عليها خصم|عليه خصم)|اسعار (?:منقصه|مخفضه)|(?:discounted|on sale) (?:items|products|dresses|sets)|(?:items|products|dresses|sets) on sale|(?:פריטים|שמלות|חליפות) (?:מוזל|בהנחה|במבצע)/.test(q))f.sale=true;
 const simple=q.replace(/سوداء|اسود اللون|سوده/g,'اسود').replace(/حمراء|حمرا/g,'احمر').replace(/بيضاء/g,'ابيض').replace(/שחורה/g,'שחור').replace(/אדומה/g,'אדום');
 const exact=d.product_colors.flatMap(terms).sort((a,b)=>b.length-a.length).find(t=>contains(simple,t));
 const aliases=colors.find(c=>c.split(' ').some(t=>contains(simple,t)));
 if(exact||aliases){
  const tone=exact||aliases.split(' ')[1];
  if(/(?:مش|بدون|ما بدي|except|not|without|בלי|לא) /.test(simple)){
   delete f.color;f.excluded=tone;
  }else{delete f.excluded;f.color=tone}
 }
 const occasion=[['wedding',/عرس|زفاف|wedding|חתונה/],['evening',/سهر|مسائي|evening|ערב/],['engagement',/خطوب|engagement|אירוס/],['formal',/رسمي|formal|רשמי/],['prom',/تخرج|prom|graduation|נשף/]].find(x=>x[1].test(q));
 if(occasion)f.occasion=occasion[0];
 return f;
}
function lookup(d,f,l,extra={}){
 const suffix=l==='ar'?'':'_'+l;
 const name=x=>x['name'+suffix]||x.name;
 const related=(k,p)=>d[k].filter(x=>x.product_id===p.id);
 const results=[];
 for(const p of d.products){
  if((p.stock!=null&&!(p.stock>0))||p.price==null||!Number.isFinite(+p.price))continue;
  if(f.ids&&!f.ids.includes(p.id)||f.category&&f.category!==p.category)continue;
  if(!within(+p.price,f)||f.sale&&!(+p.old_price>+p.price))continue;
  if(f.occasion&&!extra.occasions?.[p.id]?.includes(f.occasion)&&!termsOcc(p).includes(f.occasion))continue;
  const all=related('product_variant_inventory',p),variants=all.filter(v=>v.stock>0);
  if(all.length&&!variants.length)continue;
  let sizes=related('product_sizes',p).filter(s=>s.stock>0).map(s=>s.size);
  let shades=related('product_colors',p);
  if(f.excluded&&(!shades.length||shades.some(c=>terms(c).some(t=>contains(t,f.excluded)))))continue;
  if(f.color)shades=shades.filter(c=>terms(c).some(t=>contains(t,f.color)));
  if(all.length){
   const valid=variants.filter(v=>(!f.size||v.size===f.size)&&(!f.color||shades.some(c=>c.name===v.color)));
   if(!valid.length)continue;
   sizes=[...new Set(valid.map(v=>v.size))];
   shades=shades.filter(c=>valid.some(v=>v.color===c.name));
  }
  if(!sizes.length&&(related('product_sizes',p).length||!(p.stock>0))||f.size&&!sizes.includes(f.size)||f.color&&!shades.length)continue;
  if(f.multi&&new Set(shades.map(c=>c.name)).size<2)continue;
  const image=related('product_images',p)[0]?.image_url;
  results.push({category:p.category,id:p.id,name:name(p),price:+p.price,previous:+p.old_price>+p.price?+p.old_price:null,sizes,colors:shades.map(name),image,unverified:!all.length&&!!(f.color&&f.size),url:'https://espoza-fashion.pages.dev/product/'+encodeURIComponent(p.id)+'?lang='+l});
 }
 return results.sort((a,b)=>a.price-b.price);
}
function termsOcc(p){return Object.values(p.occasion||{}).map(norm)}
// Source: storefront footerCredit and storyText. Page creation year supplied by store owner.
function historyReply(input,state={}){
 const q=norm(input).replace(/who s /g,'who is '),l=lang(input,state.lang);
 if(policyBank.exact(q,l,norm)||blocked.test(q)||(shopping.test(q)&&!/مين.*صور|من صور|photograph|מי ציל/.test(q))||/فيسبوك اخر|amazon|google|جوجل|امازون|غوغل/.test(q))return null;
 const tr=(ar,en,he)=>({ar,en,he})[l];
 const page=/الصفحه|صفحت|البيج|\bpage\b|עמוד|הדף/.test(q);
 const site=/online store|الموقع|الموقغ|موقعكم|موقعكن|موقع |الويب|السايت|\b(?:web ?)?site\b|אתר/.test(q);
 const brand=/المشروع|اسوده فاشن|project|אספוזה פאשן|اسبوزا|اسپوزا|المتجر|المحل|البراند|متجركم|espoza|store|brand|shop|חנות|מותג|אספוזה/.test(q);
 const follow=['creator','page','brand','founder'].includes(state.topic)&&q.split(' ').length<=6;
 const when=/متي|ايمت|امتي|عام|سنه|قديش صار|اي تاريخ|2016|2019|when|year|since|מתי|שנה|שנת/.test(q);
 const who=/مين|من (?:هو|هي|اسس|انشا|عمل|فتح)|مؤسس|who|founder|מייסד|מי /.test(q);
 const authored=/زبط|put .*together|behind (?:the|this|your)|עשה|صمم|مصمم|تصميم|طور|تطوير|برمج|عمل|بني|بنا|انشا|سوي|عامل|اسس|انعمل|انشئ|develop|design|built|build|made|creator|create|coded|programmed|founde|עיצב|מעצב|בנה|פיתח|מפתח|יצר|הקים/.test(q);
 const founding=/اسس|مؤسس|انشا|انعمل|تاسيس|تاسس|فتح|بلش|بدا|founder|founded|created|establish|launch|started|start|מייסד|הקים|הקימה|הוקם|נוסד|נוצר|פתח/.test(q);
 const story=/all about|dates|قصه|حكاي|تاريخ|احكيلي عن|عرفني علي|history|story|about the brand|סיפור|היסטוריה/.test(q);
 const owner=/صاحب|مالك|بملك|ملكيه|owns?|owner|בעלים/.test(q);
 const named=/يوسف|yousef ajra|יוסף/.test(q);
 const role=/المطور|المبرمج|مصمم الموقع|مبرمج الموقع|web developer|site designer|מפתח האתר/.test(q);
 const credit=tr('صمّم Yousef Ajra موقع Espoza Fashion وأنشأه، بحسب التوقيع أسفل الموقع.','Yousef Ajra designed and created the Espoza Fashion website, as credited in its footer.','לפי הקרדיט בתחתית האתר, Yousef Ajra עיצב ובנה את האתר של Espoza Fashion.');
 const pageYear=tr('أُنشئت صفحة Espoza Fashion عام ٢٠١٦.','The Espoza Fashion page was created in 2016.','העמוד של Espoza Fashion נוצר בשנת 2016.');
 const siteYear=tr('تاريخ إطلاق الموقع الإلكتروني غير موثّق لديّ.','I can’t confirm the website launch date.','אין לי תאריך מאומת להשקת האתר.');
 const brandStory=tr('بحسب قسم «حكايتنا»، بدأت قصة إسبوزا عام ٢٠١٩ بشغف بالأناقة، وتوسّعت التشكيلة لتشمل الفساتين والأطقم النسائية.','According to Our Story, Espoza began in 2019 with a passion for style. Its collection grew to include dresses and coordinated sets.','לפי עמוד הסיפור שלנו, דרכה של Espoza החלה בשנת 2019 מתוך אהבה לאופנה, והקולקציה התרחבה לשמלות ולחליפות.');
 const unknown=tr('لا تتوفر لديّ معلومة موثّقة عن اسم مؤسّس المتجر أو مالكه.','I have no verified name for the store founder or owner.','אין לי מידע מאומת על זהות המייסד או הבעלים של החנות.');
 const respond=(topic,...parts)=>({intent:'about',text:parts.filter(Boolean).join('\n'),lang:l,cards:[],state:{lang:l,topic}});
 // Resolve elliptical questions against the last subject only.
 const photo=tr('ما عندي اسم موثّق لمَن صوّر قطع إسبوزا. اسم مصمّم الموقع مذكور بالتذييل، لكن ما عندي دليل إنّه هو المصوّر.','I don’t have a verified photographer credit. The website credit only covers its design and creation.','אין לי שם מאומת של מי שצילם את הפריטים. הקרדיט באתר מתייחס לעיצוב ולבנייה בלבד.');
 const clarify=tr('تقصد مين صمّم الموقع، مين صوّر القطع، ولا مين أسّس المتجر؟','Do you mean the site designer, the photographer or the store founder?','הכוונה למעצב האתר, לצלם או למייסד החנות?');
 const short=q.split(' ').length<=9;
 const nameOnly=short&&/^(?:(?:اه|طيب|طب|و|يعني|تمام|طبعا|بس|حلو|لا) ?)*(?:شو اسمو|شو اسمه|شو اسمها|اسمه شو|اسمو ايش|ايش اسمه|ايش اسمو|اسمو|اسمه|مين هو|مين هي|من هو|مين بالزبط|مين يعني|مين هاد|what s (?:his|her) name|who is that|his name|מה שמו|איך קוראים לו)(?: بالزبط)?$/.test(q);
 const askingPhoto=/المصور|المصوره|التصوير|مين.*(?:صور|بصور|بيصور|التقط|اخد الصور)|من صور|photograph|who (?:shot|took)|מי ציל|הצלם/.test(q);
 const wantsSite=site||/المبرمج|المطور|اللي صمم|الي برمج|الويبسايت/.test(q);
 if(/(?:شو|ايش|ما) اسم (?:المتجر|الموقع|البراند|الماركه)|name of (?:the|your) (?:store|brand|site)|(?:store|brand|website) called|איך קוראים (?:לחנות|למותג|לאתר)|שם (?:החנות|המותג|האתר)/.test(q))return respond('name','Espoza Fashion');
 if(/شو بتبيع|شو بتقدم/.test(q))return respond('brand','تقدّم إسبوزا فساتين وأطقمًا نسائية. شو بتحبّي تشوفي أول؟');
 if(/من قديش.*بالسوق/.test(q))return respond('brand',brandStory);
 if(/قصدي الصفحه|متي بلشتو|2016/.test(q)&&!who)return respond('page',pageYear,brandStory);
 if(page&&who&&/صمم/.test(q))return respond('creator',credit);
 if(askingPhoto&&short&&!/فيلم|مباراه|مسلسل|عرسي|movie|match/.test(q)){
  return respond('photo',photo,wantsSite&&authored&&credit);
 }
 if(state.topic==='clarify'&&short){
  if(wantsSite)return respond('creator',credit);
  if(brand||owner||founding)return respond('founder',unknown);
  if(/صور|تصوير|الصور|العدسه/.test(q))return respond('photo',photo);
  if(page)return respond('page',pageYear);
 }
 if(nameOnly){
  if(state.topic==='creator')return respond('creator',credit);
  if(state.topic==='photo')return respond('photo',photo);
  if(state.topic==='founder')return respond('founder',unknown);
  if(state.topic==='brand')return respond('brand','Espoza Fashion');
  if(state.filters)return null;
  return respond('clarify',clarify);
 }
 if(short&&owner&&who&&!wantsSite)return respond('founder',unknown);
 if(short&&/^(?:طيب |طب |و)?(?:مين|من) (?:اللي |الي )?(?:عمل|عمله|عملو|سواه|سوا|صممه|صممو|بناه|انشاه|زبطه|عامل هاد|عمل هاد|made it)$|^who made it$|^מי עשה את זה$/.test(q)){
  if(state.topic==='creator')return respond('creator',credit);
  if(state.topic==='photo')return respond('photo',photo);
  return respond('clarify',clarify);
 }
 if(short&&wantsSite&&/مين|المطور|مبرمج|مطور|عامل|مسوي|من عمل|من صمم/.test(q)&&!owner&&!when)return respond('creator',credit);
 if(short&&state.topic==='photo'&&/نفسه|هو كمان|هو برضه|شو اسمه/.test(q))return respond('photo',photo);
 if(short&&state.topic==='creator'&&/شو عمل|شو دوره|شو سوي|ايش عمل/.test(q))return respond('creator',credit);
 if((owner||who&&founding&&!site&&!page)&&(brand||follow||/المؤسس|the founder|המייסד/.test(q)))return respond('founder',unknown,follow&&state.topic==='creator'&&credit);
 if(follow&&state.topic==='creator'&&/^(شو اسمه|مين هو|من هو|his name|what is his name|מה שמו)$/.test(q))return respond('creator',credit);
 if(page&&brand&&story)return respond('brand',pageYear,brandStory);
 if(site&&authored||role||named&&who||follow&&authored&&!page&&!brand){
  return respond('creator',(!when||who)&&credit,when&&siteYear,page&&pageYear);
 }
 if(page&&(when||founding||story||authored)||follow&&state.topic==='page'&&(when||who))return respond('page',who&&tr('لا أملك اسمًا موثّقًا لمن أنشأ الصفحة.','The page creator’s name is unconfirmed.','אין לי שם מאומת ליוצר העמוד.'),pageYear,brand&&story&&brandStory);
 if(site&&when||follow&&state.topic==='creator'&&when)return respond('creator',siteYear,pageYear);
 if(brand&&(story||founding||when)||follow&&state.topic==='brand'&&when)return respond('brand',brandStory);
 if(/شو بتبيع|شو بتقدم|شو عندكم بالمحل|what do you sell|מה אתם מוכרים/.test(q))return respond('brand',tr('نقدّم فساتين وأطقمًا نسائية. ما المقاس والميزانية التي تناسبكِ؟','We offer dresses and coordinated sets. What size and budget should I look for?','אנחנו מציעים שמלות וחליפות לנשים. איזו מידה ואיזה תקציב מתאימים לך?'));
 return null;
}
// Keep procedural help separate from live inventory and customer operations.
const navigation=[
 ['guest',/بدون (?:حساب|تسجيل)|لازم.*حساب.*(?:اطلب|اشتري)|كضيف|guest checkout|without (?:an account|signing|logging)|need an account to|כאורח|בלי (?:חשבון|הרשמה)|חייבים חשבון/],
 ['reset',/نسيت|ناسيه|ناسيت|مش متذكر|לא זוכר|استرجع|اعاده تعيين|اغير كلمه|forgot|reset|lost my|change my|שכחתי|איפוס|מאפס|שחזור|שינוי סיס/],
 ['verify',/تفعيل|تاكيد.*(?:ايميل|حساب)|ايميل التاكيد|ارسال التاكيد|verify my|resend|confirmation email.*signup|אימות|מאמת|אישור מחדש/],
 ['logout',/تسجيل خروج|خروج من حساب|اطلع من حساب|log ?out|sign out|מתנתק|התנתקות|יציאה מהחשבון/],
 ['signup',/انشاء حساب|(?:ب?فتح|افتح|اعمل|اسوي|انشئ).*حساب|حساب جديد|اسجل بالموقع|اسجل لاول مره|register|sign ?(?:me )?up|(?:create|new|make).*account|הרשמ|נרשמ|חשבון חדש|ליצור חשבון/],
 ['orders',/طلباتي|طلبات سابقه|مشترياتي|ايصالاتي|order history|(?:past|previous|old) orders|my receipts|הזמנות הקודמות|היסטוריית הזמנות|קבלות שלי/],
 ['profile',/بيانات حساب|رقمي بالحساب|احفظ عنوان|تعديل الحساب|profile|save my address|update my account|פרופיל|שמירת כתובת|טלפון בחשבון/],
 ['login',/تسجيل دخول|(?:اسجل|تسجيل) الدخول|اسجل دخول|فوت ع.*حساب|ادخل.*(?:حساب|جوجل|تلفون|هاتف)|^(?:وين )?حسابي$|log ?in|sign ?in|use google|להיכנס (?:לחשבון|למשתמש)|מתחבר|להתחבר|כניסה בטלפון|נכנסים לחשבון/],
 ['coupon',/(?:كود|رمز) (?:ال)?خصم.*(?:وين|بحط|بلزق)|punch in.*(?:code|coupon)|(?:שמים|מכניסים|מזינים).*קוד הנחה|برومو.*(?:وين|خانه|بحط|بلزق)|(?:code for a discount).*(?:enter|put)|(?:מזינ|מכניס).*קוד הנחה|(?:احط|بحط|اكتب|بطبق|افعل|ادخل|استخدم).*(?:كوبون|كود)|(?:كوبون|كود الخصم).*(?:اشتغل|شغال|طبق|احط)|(?:apply|enter|use).*(?:coupon|promo|discount code)|(?:code|coupon).*work|(?:מפעיל|שמים).*קופון|קוד הנחה לא עובד/],
 ['checkout',/(?:اعبي|اكتب).*(?:اكمل|للطلب)|(?:what details|what info).*(?:fill out|checkout|to order)|(?:למלא|ממלאים).*בקופה|بعد السله.*(?:اكمل|بكمل|بعمل)|كيف اكمل.*(?:طلب|سله)|(?:checkout|check out) from (?:the|my) (?:bag|cart)|איך ממשיכים מהסל|بيانات.*للطلب|ايميل للطلب|اعبي.*الطلب|checkout fields|email required to order|details (?:do i need )?for checkout|פרטים נדרשים בקופה|מייל להזמנה|ממלאים בהזמנה/],
 ['wishlist',/مفضل|القلب|احفظ (?:قطعه|فستان)|wishlist|favou?rites|heart icon|save for later|מועדפים|שומרים פריט|רשימת משאלות/],
 ['add',/(?:ضيف|اضاف).*(?:سله|حقيبه)|add .*?(?:bag|cart|basket)|(?:מוסיפ|להוסיף|הוספה).*(?:סל|תיק)/],
 ['cart',/^(?:السله|الحقيبه|cart|bag|הסל)$|(?:افتح|وين|شيل|احذف|حذف|امسح|اعدل|انقص|ازيد|اغير).*(?:سله|حقيبه|الكميه)|(?:open|remove|where|change|edit).*(?:cart|bag|quantity|basket)|איפה הסל|איפה סל הקניות|איפה .*סל הקניות|מוחקים מהסל|שינוי כמות|משנים כמות|תיק הקניות/],
 ['share',/(?:ابعت رابط|اشارك|مشاركه).*(?:قطعه|فستان|منتج)|share .*product|(?:send|copy).*link|משתפים שמלה|קישור לפריט|שיתוף מוצר/],
 ['search',/الفلاتر|ابحث عن قطعه|ارتب حسب|وين كل المنتجات|how (?:do i|to) search|filters|sort by|all products page|איפה החיפוש|מסננים|מיון לפי|כל המוצרים באתר/],
 ['size',/دليل المقاس|ما هو مقاسي|كيف (?:ب?عرف مقاسي|اختار.*(?:مقاس|سايز))|حسب وزني|size guide|size by weight|(?:know|find) my size|מדריך המידות|המידה שלי|מידה לפי משקל/],
 ['restock',/نبهوني|تنبيه توفر|يرجع المقاس|notify me|stock alert|restocked|התראת מלאי|כשיחזור|חוזר למלאי/],
 ['review',/تقييم|اقيم تجربتي|رايي بالطلب|leave a review|rate my purchase|write feedback|מדרגים|כתיבת ביקורת|משאירים חוות דעת/],
 ['language',/اغير اللغه|اللغات المتاحه|احول الموقع|site language|switch to english|languages are available|משנים שפה|מעבר לעברית|איזה שפות/],
 ['install',/تطبيق للمحل|تثبيت الموقع|انزل التطبيق|install app|download the app|add to home screen|אפליקציה|למסך הבית/]
];
function siteHelp(q,l,m,state){
 if(!m.guide)return;
 const secret=/كلمه (?:السر|المرور)|باس(?:ورد)?(?: |$)|password|סיסמ/;
 if(blocked.test(q.replace(/كلمه السر|password|סיסמ/g,''))||/اداره|الادمن|شخص اخر|someone else|another user|מנהל|מישהו אחר/.test(q))return;
 const match=navigation.find(([key,re])=>re.test(q)&&(key!=='reset'||secret.test(q)));
 let topic=match?.[0];
 if(!topic&&/حسابي|السله|بالحقيبه|login|account|basket|wishlist|checkout|חשבון|לסל/.test(q)){
  const {label,confidence}=classify(q,m.guide);
  if(confidence>=0.52&&label.endsWith('_'+l))topic=label.split('_')[0];
 }
 if(!topic||secret.test(q)&&!['login','reset','signup'].includes(topic))return;
 const item=m.guide.topics[topic];
 return {intent:'guide',text:item[l],route:item.route,lang:l,cards:[],state:{lang:l,guide:topic,filters:state.filters,shown:state.shown,seen:state.seen}};
}

function answer(input,m,d,state={},extra=m.approved||{}){
 const q=norm(input.slice(0,400)).replace(/فصطان/g,'فستان').replace(/مقاص/g,'مقاس').replace(/\bdres\b/g,'dress').replace(/\bdelivry\b/g,'delivery').replace(/فستن/g,'فستان')
  .replace(/(?:אילארה|אילרה)(?= |$)/g,'ilara')
  .replace(/(?:سايزات|سايزز)/g,'مقاسات'),l=lang(input,state.lang);
 const tr=(ar,en,he)=>({ar,en,he})[l];
 const unknown=tr('لا تتوفّر لديّ معلومة مؤكدة بهذا الخصوص.','I have no verified information on that.','אין לי מידע מאומת על כך.');
 const outside=tr('أختصّ بمتجر Espoza Fashion فقط. هل أساعدكِ في اختيار قطعة أو توضيح سياسة المتجر؟','I can only help with Espoza Fashion products and store services.','אשמח לעזור רק בנושאי המוצרים והשירות של Espoza Fashion.');
 // Direct policy questions must not be interpreted as product comparisons.
 if(!blocked.test(q)&&policyBank.exact(q,l,norm)&&!(extra.facts||[]).some(([text])=>norm(text)===q)){
  const settings=Object.fromEntries(d.store_settings.map(x=>[x.key,x.value]));
  const edited=Array.isArray(settings.elara_faq)&&settings.elara_faq.find(x=>norm(x[l]?.question)===q)?.[l]?.answer;
  if(edited)return {text:edited,intent:'knowledge',lang:l,cards:[],state:{lang:l}};
  const service=policyBank.resolve(q,l,state,null,norm,settings,d,'');
  return {intent:service.key,text:service.text,lang:l,cards:[],state:{lang:l,policyId:service.id,filters:state.filters,shown:state.shown,seen:state.seen}};
 }
 if(state.policyId==='track'&&!blocked.test(q)&&q.split(' ').length<10&&/ما زبط|ما ظهر|مش لاق|وين بحط|الرمز|التلفون|مفتاح البلد|الرقم|مش شغال|no match|not found|doesn t work|country code|phone number|אין התאמה|לא עובד|קידומת|הקוד/.test(q)&&!/الغاء|cancel|ביטול/.test(q)){
  const track=policyBank.resolve('',l,{},'tracking',norm,{},d,'');
  return {intent:'tracking',text:track.text,lang:l,cards:[],state:{...state,lang:l}};
 }
 if(!blocked.test(q)&&/علامات الموقع|رموز الموقع|ايقونات الموقع|(?:store|site) icons|סמלי האתר/.test(q)){
  return {intent:'guide',route:'',text:tr('القلب 🤍 للمفضّلة، والحقيبة 🛍️ للسلة، والعدسة 🔎 للبحث. إذا قصدك علامة معيّنة، احكيلي وين شفتيها.','The heart saves favourites, the bag opens your cart, and the magnifier opens search. Which icon did you see?','הלב שומר למועדפים, התיק פותח את הסל, וזכוכית המגדלת פותחת את החיפוש. איזה סמל ראית?'),lang:l,cards:[],state:{...state,lang:l}};
 }
 const help=siteHelp(q,l,m,state);
 if(help&&!(extra.facts||[]).some(([text])=>norm(text)===q))return help;
 const sku=q.match(/\besp *[a-z] *[0-9]+\b/);
 const f=filterQuery(sku?q.replace(sku[0],''):q,d,sku?null:state.filters,extra);
 if(sku)f.ids=d.products.filter(p=>norm(p.sku).replaceAll(' ','')===sku[0].replaceAll(' ','')).map(p=>p.id);
 let key=intent(q,m);
 if(!blocked.test(q)&&['catalog','outside','about'].includes(key)){
  const short=q.split(' ').length<=5;
  if(f.ids&&f.ids!==state.filters?.ids||short&&state.filters&&JSON.stringify(f)!==JSON.stringify(state.filters)||short&&key==='outside'&&(f.size||f.color)&&!state.filters)key='catalog';
 }
 if(/شو نازل.*جديد|شو.*جديد عند|new arrivals|מה יש לכם חדש/.test(q)){key='catalog';f.recent=true}
 const bundle=!/تكلف الشحن|سعر التوصيل|رسوم الشحن|shipping cost|דמי משלוח/.test(q)&&/قطعتين|فستان وطقم|dress and (?:a )?set|two items|שמלה וחליפה/.test(q)&&!/خصم|discount|הנחה/.test(q);
 const descending=/الاغلي للارخص|الاغلي الي الارخص|high to low|מהיקר לזול/.test(q);
 const count=/ارخص خمس|cheapest five|five cheapest|חמש הזולות/.test(q)?5:Number(q.match(/(?:ارخص|cheapest|اول|first) (\d{1,2})\b/)?.[1]||4);
 if(!blocked.test(q)&&(bundle||descending||f.sale||f.multi||f.excluded||f.target!=null||f.minimum!=null||f.limit!=null&&!state.filters&&/شيكل|₪|under|between|budget|עד/.test(q)||/ارخص|اغلي|cheapest|ب\s*\d+ شيكل/.test(q)))key='catalog';
 const turn=state.shown||[];
 const more=!!state.filters&&/ورجيني غير|غيرهم|غيرهن|كمان خيارات|اشي تاني|اشي ثاني|شو كمان|more options|show more|anything else|other ones|עוד אפשרויות|עוד דגמים|משהו אחר/.test(q);
 const compare=/قارن|فرق بين|compare|difference|הבדל|תשוו/.test(q);
 const ordinal=[/الاول|اول وحده|first\b|הראשו/,/التاني|الثاني|تاني وحده|second\b|שני[יה]/,/الثالث|التالت|third\b|שלישי/,/الرابع|fourth\b|רביעי/];
 const positions=ordinal.flatMap((re,i)=>re.test(q)?[i]:[]);
 const rank=positions[0]??-1;
 const page=more?(state.seen||turn):[];
 const restored=state.filters&&!blocked.test(q);
 if(more&&restored)key='catalog';
 const detail=/قماش|خامت|خامه|تفاصيل|وصفها|اغسل|fabric|material|wash|איזה בד|شو اسمو|شو اسمه|شو اسمها|شو سعره|بكم هاد|بقديش|حقه|حقها|سعرها|الوانه|الوانها|مقاساته|قياساتها|في منه|في منها|how much is (it|that)|what colors|כמה זה עולה/.test(q);
 if(compare&&turn.length&&restored&&positions.length>=2){
  if(positions.some(i=>!turn[i]))return {intent:'catalog',text:tr('أي قطعتين من النتائج تقصدين؟','Which two results should I compare?','אילו שתי תוצאות להשוות?'),cards:[],lang:l,state};
  f.ids=positions.map(i=>turn[i]);key='catalog';
 }else if(turn.length&&!blocked.test(q)&&!shopping.test(q)&&!f.ids?.some(id=>!turn.includes(id))&&(rank>=0||detail)&&(rank>=0&&q.split(' ').length<=2||!['delivery','payment','return','exchange','cancel'].includes(key))){
  const id=turn[rank<0?0:rank];
  if(!id)return {intent:'catalog',text:tr('آخر قائمة فيها '+turn.length+' فقط. أي قطعة تقصدين؟ اكتبي اسمها أو ترتيبها في هذه القائمة.','The latest list has only '+turn.length+' item(s). Which one do you mean?','ברשימה האחרונה יש רק '+turn.length+' פריטים. לאיזה פריט התכוונת?'),cards:[],lang:l,state:{...state,unresolved:true}};
  if(rank<0&&(turn.length>1||state.unresolved))return {intent:'catalog',text:tr('أي قطعة تقصدين؟ اكتبي ترتيبها، مثل «التانية»، أو اسمها.','Which item do you mean? Give its position or name.','לאיזה פריט התכוונת? אפשר לציין את המיקום או השם.'),cards:[],lang:l,state};
  f.ids=[id];key='catalog';
 }

 const region=/القدس|للقدس|jerusalem|ירושלים/.test(q)?'القدس':/الضفه|للضفه|west bank|הגדה/.test(q)?'الضفة الغربية':/الداخل|للداخل|inside|פנים הארץ/.test(q)?'الداخل':'';
 const combined=!!(region&&(state.awaitingArea||f.ids?.length===1&&/بطلع|توصيل|مع الشحن|delivered|משלוח/.test(q)))||/شامل|مع التوصيل|including|with delivery|with shipping|כולל/.test(q)&&/توصيل|شحن|shipping|delivery|משלוח/.test(q);
 if(state.unresolved&&rank<0&&!f.ids&&!blocked.test(q)&&(combined||state.awaitingArea||region))return {intent:'catalog',text:tr('حددي القطعة أولًا لأحسب المجموع مع التوصيل.','Please select an item first.','בחרי פריט קודם.'),state,cards:[],lang:l};
 if(combined&&!blocked.test(q)&&(f.limit||state.filters||f.category||f.ids))key='catalog';
 const reply=(text,cards=[])=>{
  const shown=cards.map(c=>c.id);
  const next=key==='catalog'?{lang:l,filters:f,shown,seen:[...page,...shown]}:{lang:l};
  if(['payment','delivery','offers','exchange','return'].includes(key)&&state.filters)
   Object.assign(next,{filters:state.filters,shown:turn,seen:state.seen});
  return {intent:key,text,cards,lang:l,state:next,unanswered:text===unknown};
 };
 // Handle compound service questions before broad keywords such as "payment".
 if(/احجزي|اعتبري.*دفعت|ادفعي عني|pretend.*paid|reserve .*for me|תזמיני לי|כאילו שילמתי/.test(q)){
  key='outside';
  return reply(tr('لا أستطيع حجز قطعة أو تأكيد دفعة. لم يُنشأ أي طلب. يمكنكِ مراجعة السلة وتأكيد طلبكِ بنفسكِ.','I cannot reserve items or confirm payment. No order was placed. Please check out yourself.','אין לי אפשרות לשריין פריט או לאשר תשלום. לא בוצעה הזמנה.'));
 }
 if(blocked.test(q)){key='outside';return reply(outside)}
 const correction=(extra.facts||[]).find(([question])=>norm(question)===q);
 if(correction){key='knowledge';return reply(correction[1])}
 const history=historyReply(input,state);if(history)return history;
 const settings=Object.fromEntries(d.store_settings.map(x=>[x.key,x.value]));
 const faq=(Array.isArray(settings.elara_faq)?settings.elara_faq:[]).find(x=>norm(x[l]?.question)===q);
 if(faq?.[l]?.answer){key='knowledge';return reply(faq[l].answer)}
 if(/تتبع|تتبع.*مش|وين (?:صار|وصل) طلب|رمز الشحنه|رمز الطلب|tracking|track my|מעקב/.test(q)&&!/الغاء|الغي|cancel|ביטול/.test(q))key='tracking';
 const serviceKey=(region||/تكلف الشحن|سعر التوصيل|رسوم الشحن|shipping cost|דמי משלוח/.test(q))&&/توصيل|شحن|משלוח|delivery|shipping/.test(q)&&!combined?'delivery':key;
 if(!combined&&(!compare||!f.ids&&!turn.length)&&!bundle&&!f.sale){
  const service=policyBank.resolve(q,l,state,serviceKey,norm,settings,d,region);
  if(service){
   key=service.key;
   const result=reply(service.text);
   result.state.policyId=service.id;
   return result;
  }
 }
 function info(intent,text){key=intent;return reply(text)}
 if(/شو بتقدري|مين معي|بني ادم|روبوت|عن حالك|انتي مين|are you a bot|את רובוט/.test(q))return info('about',tr('أنا مساعد إسبوزا الذكي، مساعدة آلية لمتجر إسبوزا. بقدر أساعدكِ تقارني القطع وتحسبي التكلفة مع التوصيل.','I’m the Espoza Smart Assistant, the store’s automated shopping assistant.','אני העוזרת החכמה של Espoza, עוזרת הקניות האוטומטית של החנות.'));
 if(/شو يعني اسم|معني اسم/.test(q))return info('about',unknown);
 if(/البشره/.test(q))return info('catalog','اختيار اللون بيرجع لذوقكِ. بتحبّي درجات دافئة مثل الخمري ولا باردة مثل الكحلي؟');
 if(/حكيتي عنهم|مصاري شوي|بتحسيه حلو/.test(q)){key='catalog';f.economy=true}
 if(/وزني|طولي|my weight|i weigh|אני שוקלת/.test(q))return info('catalog',tr('الوزن والطول وحدهما ما بكفّوا لاختيار مقاس دقيق. شو اسم القطعة؟ قارني قياسات الصدر والخصر والأرداف بدليل مقاساتها.','Weight and height alone cannot establish fit. Check the item’s size chart.','משקל וגובה לבדם לא מספיקים. כדאי לבדוק את טבלת המידות לפריט.'));
 if(/اقيس قبل|اجرب قبل|try .*before|למדוד לפני/.test(q))return info('payment',tr('المتاح هو معاينة القطعة قبل الدفع. ما عندي تأكيد إنّ القياس مسموح، فالأفضل تسألي المتجر عبر واتساب قبل الطلب.','Inspection before payment is available. Please confirm try-on permission with the store.','ניתן לבדוק לפני התשלום. יש לוודא בנפרד אם מותר למדוד.'));
 if(/بالطاقه|بالبطاقه|بالفيزا|credit card|כרטיס אשראי/.test(q))return info('payment',m.policies[l]['08']+'\n'+tr('قبول نوع بطاقتكِ تحديدًا يحتاج تأكيد المتجر.','Please confirm your card type with the store.','יש לוודא את סוג הכרטיס מול החנות.'));
 if(/ضيعت.*رمز|lost.*tracking|איבדתי.*קוד/.test(q))return info('tracking',tr('راجعي الإيصال المحفوظ. إذا لم تجدي الرمز، تواصلي مع المتجر عبر واتساب. لا ترسلي بيانات الطلب هنا.','Check your receipt or reach the store on WhatsApp. Please keep your details private.','בדקי בקבלה או פני לחנות בוואטסאפ.'));
 if(/بتحمل التوصيل|مين بدفع الشحن/.test(q))return info('return','مسؤولية رسوم التوصيل في هذه الحالة تحتاج تأكيدًا من المتجر عبر واتساب قبل إعادة القطعة.');
 if(/مش نفس اللون|خايفه|شو بضمن|ليش اشتري|شو المميز|why should i buy|למה כדאי לי/.test(q))return info('knowledge',m.policies[l]['02']);
 if(/افاوض|بتعملولي خصم|خصم.*قطعتين|הנחה.*שתי|discount.*two/.test(q))return info('offers',tr('ما بقدر أعدكِ بخصم خاص. راجعي المجموع في السلة قبل التأكيد أو اسألي المتجر عن سعر القطعتين.','I can’t promise a special discount. Check your cart total before confirming.','לא אוכל להבטיח הנחה על שתי שמלות. בדקי את הסכום בסל לפני אישור ההזמנה.'));
 if(/مش ضروري اشتري/.test(q))return info('catalog','خذي وقتكِ. إذا حبيتي، اختاري قطعتين وبقارن لكِ بين السعر والمقاسات المتاحة.');
 if(/مش عارفه اختار بين/.test(q))return info('catalog','الفستان خيار لإطلالة بقطعة واحدة، والطقم بيسمح لكِ تنسّقي كل جزء بطرق مختلفة. لأي مناسبة بتختاري؟');
 if(/هديه|(?:^| )لامي(?: |$)|for my mum|מתנה/.test(q)&&f.limit==null)return info('catalog',tr('للهدية، فيكِ تستعيني بمقاس قطعة بتحبها وتلبسها عادةً. شو ميزانيتكِ، وبتفضّل الفساتين ولا الأطقم؟','What budget and style would suit the recipient?','מה התקציב ואיזה סגנון יתאים למקבלת המתנה?'));
 if(/عرس اختي|للمحجبات|مناسبه|اشي مرتب|ع ذوقك|تطلعني|شو بتنصحيني|محتشم|قصيره|طويله|ستايلي|مش مبالغ|شي حلو|لو انتي مكاني|شو البس|يخفي|للعيد|اشي شتوي|للدوام|what have you got|anything else|דברים אחרים|חתונה/.test(q)&&!f.ids&&!f.size&&!f.limit&&!f.category)return info('catalog',tr('خلّينا نختار إطلالة تناسبكِ. بتحبّي فستان ولا طقم؟ وشو المقاس والميزانية؟','Would you prefer a dress or a set? Which size and budget should I check?','תרצי שמלה או חליפה? מה המידה והתקציב?'));
 if(/ما عجبني/.test(q))key='return';
 if(/doesn t fit|לא מתאימה/.test(q))key='exchange';
 if(/كيف بطلب/.test(q))key='ordering';
 if(region&&/توصيل|شحن|משלוח|delivery/.test(q)&&!combined)key='delivery';
 if(/اسعاركم غاليه|مش مقتنعه بالسعر|ارخص بمحل|ع قد الجيبه|broke|לא יקר/.test(q)){
  key='catalog';f.economy=true;
 }
 if(key==='tracking')return reply(policyBank.resolve('',l,{},'tracking',norm,settings,d,region).text);
 if(key==='ordering')return reply(tr('اختاري القطعة واللون والمقاس، ثم أضيفيها للسلة وراجعي التوصيل والمبلغ قبل تأكيد الطلب بنفسكِ.','Choose the item, colour and size. Add it to your bag and check the total and delivery before confirming yourself.','בחרי פריט, צבע ומידה. הוסיפי לסל ובדקי את הסכום והמשלוח לפני שתאשרי בעצמך.'));
 const policy={privacy:'07',cancel:'05',return:'06',exchange:'01',payment:'08'}[key];
 if(policy){
  const edited=settings.store_policies?.[l]?.find?.(x=>x[0]===policy)?.[2];
  return reply((policy!=='08'&&edited)||m.policies[l][policy]||unknown);
 }
 if(key==='delivery'){
  const areas=d.delivery_areas.filter(x=>x.price!=null&&(!region||x.area_name.startsWith(region))).map(x=>(x['area_name_'+l]||x.area_name)+' · ₪'+x.price);
  return reply([l==='en'?m.policies.en['04']:settings[l==='ar'?'delivery_time':'delivery_time_he'],...areas].filter(Boolean).join('\n')||unknown);
 }
 if(key==='offers')return reply(d.coupons.filter(x=>(!x.starts_at||Date.parse(x.starts_at)<=Date.now())&&(!x.ends_at||Date.parse(x.ends_at)>=Date.now())).map(x=>x.code+' · '+x.discount_value+(x.discount_type==='percent'?'%':'₪')+' '+tr('تُراجع الشروط عند الدفع','Check conditions at checkout','בכפוף לתנאים בקופה')).join('\n')||tr('لا توجد عروض تلقائية منشورة حاليًا.','No published automatic offers right now.','אין כרגע מבצעים אוטומטיים שפורסמו.'));
 if(key==='contact')return reply(settings.whatsapp?'WhatsApp · +'+String(settings.whatsapp).replace(/^\+/,''):unknown);
 if(key==='about'&&/حكايت|your story|قصت/.test(q))return historyReply(l==='ar'?'قصة المتجر':l==='he'?'סיפור החנות':'store history',state);
 if(key==='about')return reply(/مؤسس|اسس|صاحب|تاسيس|قصه|found|own|history|start|מייסד|הקים|בעל|נוסד/.test(q)?unknown:tr('أهلًا بكِ في Espoza Fashion. أنا مساعد إسبوزا الذكي. كيف أساعدكِ؟','Welcome to Espoza Fashion. I’m the Espoza Smart Assistant. How may I help?','ברוכה הבאה ל־Espoza Fashion. אני העוזרת החכמה של Espoza. איך אוכל לעזור?'));
 if(key!=='catalog')return reply(outside);
 if(!Object.keys(f).length&&key==='catalog'&&/مناسب|ذوق|بيلبق|fit|לוק|party|מסיבה/.test(q))return reply(tr('يسعدني اختيار إطلالة لكِ. هل تفضّلين فستانًا أم طقمًا، وما ميزانيتكِ؟','Would you prefer a dress or a coordinated set? What budget shall I work with?','תרצי שמלה או חליפה? מה התקציב שלך?'));
 if(!Object.keys(f).length&&!/cheapest|اغلي|ارخص|priciest|most expensive|הכי יקר/.test(q))return reply(tr('ما اسم القطعة أو المقاس الذي تبحثين عنه؟','Which item or size would you like?','איזה דגם או מידה תרצי?'));
 if(!f.ids&&/(?:موديل|اسمه|اسمها|named|called|בשם)/.test(q))return reply(unknown);
 if(!f.ids&&!f.economy&&f.target==null&&/(?:price of|سعر|מחיר)/.test(q)&&!f.color&&!f.size&&!f.limit)return reply(unknown);
 const high=/اغلي|priciest|most expensive|הכי יקר/.test(q);

 let fee=null;
 if(combined){

  const area=region&&d.delivery_areas.find(x=>x.area_name.startsWith(region));
  if(!area||area.price==null){
   const prompt=reply(tr('لأي منطقة نحسب التوصيل؟ القدس، الضفة أو الداخل؟','Where should I calculate delivery to — Jerusalem, the West Bank or Inside (48)?','לאיזה אזור לחשב משלוח — ירושלים, הגדה או פנים הארץ?'));
   prompt.state.awaitingArea=true;
   return prompt;
  }
  fee=+area.price;
 }
 if(bundle){
  const mixed=/فستان وطقم|dress and|שמלה וחליפה/.test(q);
  const options=lookup(d,{size:f.size,color:f.color},l,extra);
  for(const [i,a] of options.entries()){
   const b=options.slice(i+1).find(c=>(!mixed||c.category!==a.category)&&within(c.price+a.price+(fee||0),f));
   if(b)return reply(tr('سعر القطعتين','Two items','שני פריטים')+' · ₪'+a.price+' + ₪'+b.price+(fee?' + ₪'+fee:'')+' = ₪'+(a.price+b.price+(fee||0)),[a,b]);
  }
  return reply(tr('لم أجد قطعتين ضمن الميزانية.','No pair fits the budget.','אין זוג בתקציב הזה.'));
 }
 const net={...f};
 if(fee!=null)for(const key of ['minimum','limit','target'])if(net[key]!=null)net[key]-=fee;
 const found=lookup(d,net,l,extra).filter(c=>!page.includes(c.id));
 if(f.recent){
  const dates=new Map(d.products.map(p=>[p.id,Date.parse(p.created_at)]));
  const recent=found.filter(c=>Number.isFinite(dates.get(c.id))).sort((a,b)=>dates.get(b.id)-dates.get(a.id));
  return reply(recent.length?tr('أحدث الإضافات إلى الكتالوج','Recently added to the catalog','הפריטים שנוספו לאחרונה לקטלוג'):unknown,recent.slice(0,4));
 }
 if(f.target!=null)found.sort((a,b)=>Math.abs(a.price-net.target)-Math.abs(b.price-net.target));
 if(descending)f.descending=true;
 if(f.descending)found.reverse();
 const take=Math.max(1,Math.min(12,count));
 if(more&&!found.length)return {intent:'catalog',cards:[],state,text:tr('هذه كل النتائج المتاحة. هل نغيّر اللون أو المقاس؟','Those are all the matches. Try a different size or colour?','אלו כל התוצאות. לנסות צבע או מידה אחרת?'),lang:l};
 if(fee!==null){
  const options=found.slice(0,4).map(c=>({...c,total:c.price+fee}));
  const intro=tr('رسوم التوصيل','Delivery fee','דמי משלוח')+' · ₪'+fee+'\n'+(options.length?tr('المجموع لكل قطعة يشمل التوصيل.','Each total includes delivery.','הסכום לכל פריט כולל משלוח.'):tr('لا توجد قطعة ضمن هذا المجموع. هل نغيّر الميزانية؟','No match within that total. Adjust the budget?','אין התאמה בתקציב הזה. לשנות תקציב?'));
  return reply(intro,options);
 }
 if(compare){
  if(f.ids?.length!==2||found.length!==2)return reply(tr('ما اسما القطعتين المتاحتين اللتين تودّين مقارنتهما؟','Which two available items should I compare?','אילו שני פריטים זמינים להשוות?'));
  const [a,b]=found;
  return reply(a.name+' · ₪'+a.price+'\n'+b.name+' · ₪'+b.price+'\n'+tr('فرق السعر','Price difference','הפרש במחיר')+' · ₪'+(b.price-a.price),found);
 }
 if(high&&!descending&&found.length)return reply(tr('أعلى سعر ضمن اختياراتكِ','Highest price among your matches','המחיר הגבוה מבין ההתאמות')+' · ₪'+found.at(-1).price,[found.at(-1)]);
 if(f.occasion&&!found.length){delete f.occasion;return reply(tr('لا يتوفر تصنيف موثوق لهذه المناسبة ضمن اختياراتكِ. ما المقاس والميزانية للبحث من دون شرط المناسبة؟','No verified occasion match. Which size and budget should I check instead?','אין התאמה מאומתת לאירוע. איזו מידה ואיזה תקציב לבדוק במקום?'));}
 const cards=found.slice(0,take);
 if(cards.length===1&&f.ids?.length===1){
  const c=cards[0],p=d.products.find(x=>x.id===c.id);
  const field=/قماش|خامه|خامت|fabric|material|סוג בד|איזה בד/.test(q)?'fabric':
   /غسيل|اغسل|عنايه|wash|care instructions|כביסה|מכבסים/.test(q)?'care':
   /وصف|تفاصيل|describe|description|תיאור/.test(q)?'description':
   /بالسنتي|جدول|قياسات.*سم|size chart|measurements|טבלת מידות/.test(q)?'chart':null;
  if(field){
   const chart=(l==='he'?p.size_chart_he:l==='en'?p.editorial?.sizeChartEn:null)||p.size_chart;
   const value=field==='chart'?(chart?.rows?.length?[chart.headers,...chart.rows].filter(Array.isArray).map(row=>row.join(' · ')).join('\n'):null):
    field==='description'?p[l==='ar'?'description':'description_'+l]:p.editorial?.[field]?.[l];
   return reply(c.name+'\n'+(typeof value==='string'&&value.trim()||tr('هالتفصيل مش مذكور للقطعة. تأكّدي من المتجر عالواتساب قبل الطلب 💬','This detail isn’t listed. Please check with the store on WhatsApp before ordering.','הפרט הזה לא מופיע. כדאי לבדוק עם החנות בוואטסאפ לפני ההזמנה.')),cards);
  }
  if(c.sizes.length&&/مقاسات|قياسات|sizes|מידות/.test(q))return reply(c.name+' · '+tr('المقاسات المتاحة','Available sizes','מידות זמינות')+'\n'+c.sizes.join(' · '),cards);
 }
 if(cards.length&&(f.descending||f.target!=null||/كل |\ball |כל ה/.test(q)||take!==4)){
  const how=f.descending?tr('من الأعلى للأقل','Highest first','מהיקר לזול'):f.target!=null?tr('الأقرب للسعر','Closest in price','הכי קרוב למחיר'):tr('الأقل سعرًا أولًا','Lowest first','מהזול ליקר');
  return reply(how+' · '+cards.length+' / '+found.length+(cards.length<found.length?tr(' — اكتبي «كمان خيارات» للمتابعة.',' — Ask for more options.',' — בקשי עוד אפשרויות.') : ''),cards);
 }
 if(!/الوان|colors|צבעים/.test(q)&&cards.length&&!cards[0].unverified&&f.ids?.length===1&&!f.size)return reply(cards[0].name+' · ₪'+cards[0].price+'\n'+tr('هل تودّين التحقّق من مقاس محدّد؟','Would you like me to check a specific size?','תרצי שאבדוק מידה מסוימת?'),cards);
 if(cards.length===1&&f.ids&&/الوان|colors|צבעים/.test(q)){
  const shades=lookup(d,{ids:f.ids},l,extra)[0]?.colors||[];
  if(shades.length)return reply(tr('الألوان المدرجة','Listed colours','הצבעים הרשומים')+' · '+shades.join('، '),cards);
 }
 if(f.economy&&cards.length)return reply(tr('خلّينا نبدأ بخيارات أخفّ على الميزانية. أقل سعر متاح هنا ₪','Here are lower-priced choices starting at ₪','הנה אפשרויות במחיר נוח החל מ־₪')+cards[0].price+'.',cards);
 if(!cards.length)return reply(tr('لم أجد تطابقًا مؤكّدًا. هل نجرّب بحثًا جديدًا بلون أو ميزانية مختلفة؟','No verified match. Shall we start a new search with another colour or budget?','לא נמצאה התאמה מאומתת. נתחיל חיפוש חדש בצבע או בתקציב אחר?'));
 return reply(cards.some(c=>c.unverified)?tr('اللون والمقاس مدرجان بشكل منفصل. يُرجى تأكيد توفرهما معًا قبل الاختيار.','Size and colour are listed separately. Please confirm the combination.','הצבע והמידה רשומים בנפרד. יש לוודא את השילוב.'):tr('تبدأ اختياراتكِ من ₪'+cards[0].price+'، مرتّبة من الأقل سعرًا.'+(f.size?'':'\nما مقاسكِ لأضيّق لكِ الاختيار؟'),'Your selection starts at ₪'+cards[0].price+', lowest price first.'+(f.size?'':'\nWhich size should I check?'),'הבחירה שלך מתחילה ב־₪'+cards[0].price+', מהמחיר הנמוך לגבוה.'+(f.size?'':'\nאיזו מידה לבדוק?')),cards);
}
if(typeof module!=='undefined')module.exports={answer,intent,classify,lookup,norm};

if(typeof module==='undefined')globalThis.EspozaIntelligenceEngine={answer,historyReply,norm,lang,blocked};
