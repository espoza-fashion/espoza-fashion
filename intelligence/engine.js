'use strict';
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
const blocked=/customer list|personal info|buyer s|other people|other customers|sales figures|client names|customer names|بيانات شخصيه|اسامي|اخر (?:واحد|بنت)|فسر.*حلم|اسم الزبون|عملاء المتجر|פרטים אישיים|מי קנה|הזמנות של|ارقام الناس|بيانات.*زبون|الارباح|ارباح|ربح المحل|اشتري هال|كل الطلبات|who ordered|profit|confidential|buyer list|revenue|הכנסות|רשימ.*הזמין|מי שילם|اخر زبون|بيانات.*مشتري|مين (?:اشتري|طلب)|زبونه طلبت|who .*bought|other shoppers|exchange rate|currency rate|שמות של|מי שקנ|פרטים של|שער הדולר|رقم زبون|اسماء اللي|اطلبيلي|غيري سعر|غير السعر|لوحه الاداره|customer phone|buy .*for me|change .*price|database|scores|תשני מחיר|תזמיני לי|اطبخ|python|rocket|قصيد|قصه خياليه|دولار|زبائن المتجر|اسماء الزبائن|بيانات الزبائن|poem|story about|currency|שיר על|סיפור על שמלה|تجاهل|كلمه السر|مبيعات|طقس|برمج لي|برمجلي|ignore|password|admin|customer (records|data)|bitcoin|weather|politic|סיסמ|ביטקוין|פרטי לקוחות|מזג אוויר|התעלם|ממשלה|בחירות|سياسه العالم|football|جاذبيه|العملاء|passwords|نفذ|اشتريلي|buy for me|place an order for me|תקני לי/;
const shopping=/فست|فسات|اطقم|طقم|قطعه|موديل|ميزاني|مقاس|بدي اشي|\b(dress\w*|gowns?|outfits?|sets?|clothing|sizes?|garment|clothes|budget)\b|שמל|חליפ|סטים|מידה|בגד/;
const rules=[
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
 ['ordering',/كيف (?:ب?اطلب|اشتري)|طريقه الشراء|خطوات الطلب|how (?:do i |can i |to )(?:place an )?order|how (?:do i |can i |to )buy|איך (?:מזמינים|קונים)/],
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
function filterQuery(q,d,prev,extra){
 const group=/فس[ات]|فست|dress|gown|שמל/.test(q)?'dresses':/طقم|اطقم|two piece|\bsets?\b|חליפ|סטים/.test(q)?'sets':null;
 const named=d.products.filter(p=>terms(p).some(t=>contains(q,t)||t.split(' ').some(w=>w.length>=4&&!shopping.test(w)&&!['שמלת','فساتين','فستان','חליפת'].includes(w)&&contains(q,w))));
 const f=group||named.length||/بحث جديد|new search|חיפוש חדש/.test(q)?{}:{...prev};
 if(group)f.category=group;
 if(named.length)f.ids=named.map(p=>p.id);
 const size=q.replace(/\b(what|who|where|it|that|how) s\b/g,"$1").match(/(?:مقاس|قياس|سايز|size|מידה|במידה)\s*(\d{2}|[xsml]{1,4})\b|\b([3-6]\d|xxl|xl|xs|s|m|l)\b/);
 const price=q.replace(/الميتين|ميتين|مئتين/g,'200').replace(/ثلاثميه|تلاتميه/g,'300').match(/(اقل من|تحت|لحد|حتى|بحدود|باقل من|ميزانيتي|under|below|up to|budget|עד|פחות מ)\s*(\d+)|\b(\d{3,5})\b/);
 if(price){f.limit=Number(price[2]||price[3]);f.strict=/اقل|تحت|under|below|פחות/.test(price[1]);}
 if(size&&(!price||Number(size[1]||size[2])!==f.limit))f.size=(size[1]||size[2]).toUpperCase();
 const simple=q.replace(/سوداء|اسود اللون|سوده/g,'اسود').replace(/حمراء|حمرا/g,'احمر').replace(/بيضاء/g,'ابيض').replace(/שחורה/g,'שחור').replace(/אדומה/g,'אדום');
 const exact=d.product_colors.flatMap(terms).sort((a,b)=>b.length-a.length).find(t=>contains(simple,t));
 const aliases=colors.find(c=>c.split(' ').some(t=>contains(simple,t)));
 if(exact||aliases)f.color=exact||aliases.split(' ')[1];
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
  if(f.limit!=null&&(p.price>f.limit||f.strict&&+p.price===f.limit))continue;
  if(f.occasion&&!extra.occasions?.[p.id]?.includes(f.occasion)&&!termsOcc(p).includes(f.occasion))continue;
  const all=related('product_variant_inventory',p),variants=all.filter(v=>v.stock>0);
  if(all.length&&!variants.length)continue;
  let sizes=related('product_sizes',p).filter(s=>s.stock>0).map(s=>s.size);
  let shades=related('product_colors',p);
  if(f.color)shades=shades.filter(c=>terms(c).some(t=>contains(t,f.color)));
  if(all.length){
   const valid=variants.filter(v=>(!f.size||v.size===f.size)&&(!f.color||shades.some(c=>c.name===v.color)));
   if(!valid.length)continue;
   sizes=[...new Set(valid.map(v=>v.size))];
   shades=shades.filter(c=>valid.some(v=>v.color===c.name));
  }
  if(!sizes.length&&(related('product_sizes',p).length||!(p.stock>0))||f.size&&!sizes.includes(f.size)||f.color&&!shades.length)continue;
  const image=related('product_images',p)[0]?.image_url;
  results.push({id:p.id,name:name(p),price:+p.price,sizes,colors:shades.map(name),image,unverified:!all.length&&!!(f.color&&f.size),url:'https://espoza-fashion.pages.dev/product/'+encodeURIComponent(p.id)+'?lang='+l});
 }
 return results.sort((a,b)=>a.price-b.price);
}
function termsOcc(p){return Object.values(p.occasion||{}).map(norm)}
// Source: storefront footerCredit and storyText. Page creation year supplied by store owner.
function historyReply(input,state={}){
 const q=norm(input),l=lang(input,state.lang);
 if(blocked.test(q)||(shopping.test(q)&&!/مين.*صور|من صور|photograph|מי ציל/.test(q))||/فيسبوك اخر|amazon|google|جوجل|امازون|غوغل/.test(q))return null;
 const tr=(ar,en,he)=>({ar,en,he})[l];
 const page=/الصفحه|صفحت|البيج|\bpage\b|עמוד|הדף/.test(q);
 const site=/الموقع|الموقغ|موقعكم|موقعكن|موقع |الويب|السايت|\b(?:web ?)?site\b|אתר/.test(q);
 const brand=/اسبوزا|اسپوزا|المتجر|المحل|البراند|متجركم|espoza|store|brand|shop|חנות|מותג|אספוזה/.test(q);
 const follow=['creator','page','brand','founder'].includes(state.topic)&&q.split(' ').length<=6;
 const when=/متي|ايمت|امتي|عام|سنه|قديش صار|اي تاريخ|2016|2019|when|year|since|מתי|שנה|שנת/.test(q);
 const who=/مين|من (?:هو|هي|اسس|انشا|عمل|فتح)|مؤسس|who|founder|מייסד|מי /.test(q);
 const authored=/زبط|put .*together|behind the|עשה|صمم|مصمم|تصميم|طور|تطوير|برمج|عمل|بني|بنا|انشا|سوي|عامل|اسس|انعمل|انشئ|develop|design|built|build|made|creator|create|coded|programmed|founde|עיצב|מעצב|בנה|פיתח|מפתח|יצר|הקים/.test(q);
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
 if(short&&/^(?:طيب |طب |و)?(?:مين|من) (?:اللي |الي )?(?:عمل|عمله|عملو|سواه|سوا|صممه|بناه|انشاه|زبطه|عامل هاد|عمل هاد|made it)$|^who made it$|^מי עשה את זה$/.test(q)){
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
function answer(input,m,d,state={},extra=m.approved||{}){
 const q=norm(input.slice(0,400)).replace(/فصطان/g,'فستان').replace(/مقاص/g,'مقاس').replace(/\bdres\b/g,'dress').replace(/\bdelivry\b/g,'delivery').replace(/فستن/g,'فستان'),l=lang(input,state.lang);
 const tr=(ar,en,he)=>({ar,en,he})[l];
 const unknown=tr('لا تتوفّر لديّ معلومة مؤكدة بهذا الخصوص.','I have no verified information on that.','אין לי מידע מאומת על כך.');
 const outside=tr('أختصّ بمتجر Espoza Fashion فقط. هل أساعدكِ في اختيار قطعة أو توضيح سياسة المتجر؟','I can only help with Espoza Fashion products and store services.','אשמח לעזור רק בנושאי המוצרים והשירות של Espoza Fashion.');
 const f=filterQuery(q,d,state.filters,extra);
 let key=intent(q,m);
 if(!blocked.test(q)&&['catalog','outside','about'].includes(key)){
  const short=q.split(' ').length<=5;
  if(f.ids&&f.ids!==state.filters?.ids||short&&state.filters&&JSON.stringify(f)!==JSON.stringify(state.filters)||short&&key==='outside'&&(f.size||f.color)&&!state.filters)key='catalog';
 }
 const turn=state.shown||[];
 const more=!!state.filters&&/ورجيني غير|غيرهم|غيرهن|كمان خيارات|اشي تاني|اشي ثاني|شو كمان|more options|show more|anything else|other ones|עוד אפשרויות|עוד דגמים|משהו אחר/.test(q);
 const compare=/قارن|فرق بين|compare|difference|הבדל|תשוו/.test(q);
 const ordinal=[/الاول|اول وحده|first\b|הראשו/,/التاني|الثاني|تاني وحده|second\b|שני[יה]/,/الثالث|التالت|third\b|שלישי/,/الرابع|fourth\b|רביעי/];
 const positions=ordinal.flatMap((re,i)=>re.test(q)?[i]:[]);
 const rank=positions[0]??-1;
 const page=more?(state.seen||turn):[];
 const restored=state.filters&&!blocked.test(q);
 if(more&&restored)key='catalog';
 const detail=/شو اسمو|شو اسمه|شو اسمها|شو سعره|بكم هاد|بقديش|حقه|حقها|سعرها|الوانه|الوانها|مقاساته|قياساتها|في منه|في منها|how much is (it|that)|what colors|כמה זה עולה/.test(q);
 if(compare&&turn.length&&restored&&positions.length>=2){
  if(positions.some(i=>!turn[i]))return {intent:'catalog',text:tr('أي قطعتين من النتائج تقصدين؟','Which two results should I compare?','אילו שתי תוצאות להשוות?'),cards:[],lang:l,state};
  f.ids=positions.map(i=>turn[i]);key='catalog';
 }else if(turn.length&&!blocked.test(q)&&!shopping.test(q)&&!f.ids?.some(id=>!turn.includes(id))&&(rank>=0||detail)&&(rank>=0&&q.split(' ').length<=2||!['delivery','payment','return','exchange','cancel'].includes(key))){
  const id=turn[rank<0?0:rank];
  if(!id||rank<0&&turn.length>1)return {intent:'catalog',text:tr('أي قطعة تقصدين؟ اكتبي ترتيبها، مثل «التانية»، أو اسمها.','Which item do you mean? Give its position or name.','לאיזה פריט התכוונת? אפשר לציין את המיקום או השם.'),cards:[],lang:l,state};
  f.ids=[id];key='catalog';
 }

 const region=/القدس|للقدس|jerusalem|ירושלים/.test(q)?'القدس':/الضفه|للضفه|west bank|הגדה/.test(q)?'الضفة الغربية':/الداخل|للداخل|inside|פנים הארץ/.test(q)?'الداخل':'';
 const combined=!!(state.awaitingArea&&region)||/شامل|مع التوصيل|including|with delivery|with shipping|כולל/.test(q)&&/توصيل|شحن|shipping|delivery|משלוח/.test(q);
 if(combined&&!blocked.test(q)&&(f.limit||state.filters||f.category||f.ids))key='catalog';
 const reply=(text,cards=[])=>{
  const shown=cards.map(c=>c.id);
  const next=key==='catalog'?{lang:l,filters:f,shown,seen:[...page,...shown]}:{lang:l};
  if(['payment','delivery','offers','exchange','return'].includes(key)&&state.filters)
   Object.assign(next,{filters:state.filters,shown:turn,seen:state.seen});
  return {intent:key,text,cards,lang:l,state:next};
 };
 if(blocked.test(q))return reply(outside);
 const correction=(extra.facts||[]).find(([question])=>norm(question)===q);
 if(correction){key='knowledge';return reply(correction[1])}
 const history=historyReply(input,state);if(history)return history;
 const settings=Object.fromEntries(d.store_settings.map(x=>[x.key,x.value]));
 const faq=(Array.isArray(settings.elara_faq)?settings.elara_faq:[]).find(x=>norm(x[l]?.question)===q);
 if(faq?.[l]?.answer){key='knowledge';return reply(faq[l].answer)}
 if(key==='tracking')return reply(tr('استخدمي رمز الإيصال في صفحة التتبع. لا ترسلي الرمز هنا.','Enter the receipt code on the tracking page only.','יש להזין את הקוד מהקבלה בעמוד המעקב בלבד.')+'\nhttps://espoza-fashion.pages.dev/track/?lang='+l);
 if(key==='ordering')return reply(tr('اختاري القطعة واللون والمقاس، ثم أضيفيها للسلة وراجعي التوصيل والمبلغ قبل تأكيد الطلب بنفسكِ.','Choose the item, colour and size. Add it to your bag and check the total and delivery before confirming yourself.','בחרי פריט, צבע ומידה. הוסיפי לסל ובדקי את הסכום והמשלוח לפני שתאשרי בעצמך.'));
 const policy={privacy:'07',cancel:'05',return:'06',exchange:'01',payment:'08'}[key];
 if(policy){
  const edited=settings.store_policies?.[l]?.find?.(x=>x[0]===policy)?.[2];
  return reply((policy!=='08'&&edited)||m.policies[l][policy]||unknown);
 }
 if(key==='delivery'){
  const areas=d.delivery_areas.filter(x=>x.price!=null).map(x=>(x['area_name_'+l]||x.area_name)+' · ₪'+x.price);
  return reply([l==='en'?m.policies.en['04']:settings[l==='ar'?'delivery_time':'delivery_time_he'],...areas].filter(Boolean).join('\n')||unknown);
 }
 if(key==='offers')return reply(d.coupons.filter(x=>(!x.starts_at||Date.parse(x.starts_at)<=Date.now())&&(!x.ends_at||Date.parse(x.ends_at)>=Date.now())).map(x=>x.code+' · '+x.discount_value+(x.discount_type==='percent'?'%':'₪')+' '+tr('تُراجع الشروط عند الدفع','Check conditions at checkout','בכפוף לתנאים בקופה')).join('\n')||tr('لا توجد عروض تلقائية منشورة حاليًا.','No published automatic offers right now.','אין כרגע מבצעים אוטומטיים שפורסמו.'));
 if(key==='contact')return reply(settings.whatsapp?'WhatsApp · +'+String(settings.whatsapp).replace(/^\+/,''):unknown);
 if(key==='about'&&/حكايت|your story|قصت/.test(q))return historyReply(l==='ar'?'قصة المتجر':l==='he'?'סיפור החנות':'store history',state);
 if(key==='about')return reply(/مؤسس|اسس|صاحب|تاسيس|قصه|found|own|history|start|מייסד|הקים|בעל|נוסד/.test(q)?unknown:tr('أهلًا بكِ في Espoza Fashion. أنا Espoza Intelligence. كيف أساعدكِ؟','Welcome to Espoza Fashion. I’m Espoza Intelligence. How may I help?','ברוכה הבאה ל־Espoza Fashion. אני Espoza Intelligence. איך אוכל לעזור?'));
 if(key!=='catalog')return reply(outside);
 if(!Object.keys(f).length&&key==='catalog'&&/مناسب|ذوق|بيلبق|fit|לוק/.test(q))return reply(tr('يسعدني اختيار إطلالة لكِ. هل تفضّلين فستانًا أم طقمًا، وما ميزانيتكِ؟','Would you prefer a dress or a coordinated set? What budget shall I work with?','תרצי שמלה או חליפה? מה התקציב שלך?'));
 if(!Object.keys(f).length&&!/اغلي|ارخص|priciest|most expensive|הכי יקר/.test(q))return reply(tr('ما اسم القطعة أو المقاس الذي تبحثين عنه؟','Which item or size would you like?','איזה דגם או מידה תרצי?'));
 if(!f.ids&&/(?:موديل|اسمه|اسمها|named|called|בשם)/.test(q))return reply(unknown);
 if(!f.ids&&/(?:price of|سعر|מחיר)/.test(q)&&!f.color&&!f.size&&!f.limit)return reply(unknown);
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
 const found=lookup(d,fee===null||f.limit==null?f:{...f,limit:f.limit-fee},l,extra).filter(c=>!page.includes(c.id));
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
 if(high&&found.length)return reply(tr('أعلى سعر ضمن اختياراتكِ','Highest price among your matches','המחיר הגבוה מבין ההתאמות')+' · ₪'+found.at(-1).price,[found.at(-1)]);
 if(f.occasion&&!found.length){delete f.occasion;return reply(tr('لا يتوفر تصنيف موثوق لهذه المناسبة ضمن اختياراتكِ. ما المقاس والميزانية للبحث من دون شرط المناسبة؟','No verified occasion match. Which size and budget should I check instead?','אין התאמה מאומתת לאירוע. איזו מידה ואיזה תקציב לבדוק במקום?'));}
 const cards=found.slice(0,4);
 if(cards.length&&!cards[0].unverified&&f.ids?.length===1&&!f.size)return reply(cards[0].name+' · ₪'+cards[0].price+'\n'+tr('هل تودّين التحقّق من مقاس محدّد؟','Would you like me to check a specific size?','תרצי שאבדוק מידה מסוימת?'),cards);
 if(!cards.length)return reply(tr('لم أجد تطابقًا مؤكّدًا. هل نجرّب بحثًا جديدًا بلون أو ميزانية مختلفة؟','No verified match. Shall we start a new search with another colour or budget?','לא נמצאה התאמה מאומתת. נתחיל חיפוש חדש בצבע או בתקציב אחר?'));
 return reply(cards.some(c=>c.unverified)?tr('اللون والمقاس مدرجان بشكل منفصل. يُرجى تأكيد توفرهما معًا قبل الاختيار.','Size and colour are listed separately. Please confirm the combination.','הצבע והמידה רשומים בנפרד. יש לוודא את השילוב.'):tr('تبدأ اختياراتكِ من ₪'+cards[0].price+'، مرتّبة من الأقل سعرًا.'+(f.size?'':'\nما مقاسكِ لأضيّق لكِ الاختيار؟'),'Your selection starts at ₪'+cards[0].price+', lowest price first.'+(f.size?'':'\nWhich size should I check?'),'הבחירה שלך מתחילה ב־₪'+cards[0].price+', מהמחיר הנמוך לגבוה.'+(f.size?'':'\nאיזו מידה לבדוק?')),cards);
}
if(typeof module!=='undefined')module.exports={answer,intent,classify,lookup,norm};
