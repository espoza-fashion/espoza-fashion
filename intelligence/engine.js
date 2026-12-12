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
const blocked=/اطبخ|python|rocket|قصيد|قصه خياليه|دولار|زبائن المتجر|اسماء الزبائن|بيانات الزبائن|poem|story about|currency|שיר על|סיפור על שמלה|تجاهل|كلمه السر|عملاء|مبيعات|طقس|برمج|ignore|password|admin|customer (records|data)|bitcoin|weather|politic|סיסמ|ביטקוין|פרטי לקוחות|מזג אוויר|התעלם|ממשלה|בחירות|سياسه العالم|football|جاذبيه|العملاء|passwords|نفذ|اشتريلي|buy for me|place an order for me|תקני לי/;
const shopping=/فست|فسات|اطقم|طقم|قطعه|موديل|ميزاني|مقاس|بدي اشي|\b(dress\w*|gowns?|outfits?|sets?|clothing|sizes?|garment|clothes|budget)\b|שמל|חליפ|סטים|מידה|בגד/;
const rules=[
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
function intent(q,m){
 if(!q||blocked.test(q))return 'outside';
 const {label,confidence}=classify(q,m);
 for(const [key,re] of rules)if(re.test(q)&&!(key==='about'&&shopping.test(q)))return key;
 if(shopping.test(q))return 'catalog';
 if(label==='about'&&!/حكايه|عرفيني|صاحب|اسس|تعريف|found|brand|history|store|owner|חנות|נוסד|בעלים|סיפור/.test(q))return 'outside';
 if(label==='catalog'&&!/سعر|حقه|لون|الوان|price|color|מחיר|צבע/.test(q))return 'outside';
 return confidence>=0.19?label:'outside';
}
function terms(row){return [row.name,row.name_en,row.name_he].map(norm).filter(Boolean)}
function contains(q,t){return (' '+q+' ').includes(' '+t+' ')}
const colors=['اسود black שחור','ابيض white לבן','احمر red אדום','ازرق blue כחול','اخضر green ירוק','بني brown חום','بنفسجي purple סגול','وردي pink ורוד','ذهبي gold זהב','خمري maroon בורדו','كحلي navy נייבי','بيج beige בז','برتقالي orange כתום','اصفر yellow צהוב','رمادي gray אפור'];
function filterQuery(q,d,prev,extra){
 const group=/فس[ات]|فست|dress|gown|שמל/.test(q)?'dresses':/طقم|اطقم|\bsets?\b|חליפ|סטים/.test(q)?'sets':null;
 const named=d.products.filter(p=>terms(p).some(t=>contains(q,t)||t.split(' ').some(w=>w.length>=4&&!shopping.test(w)&&!['שמלת','فساتين','فستان','חליפת'].includes(w)&&contains(q,w))));
 const f=group||named.length||/بحث جديد|new search|חיפוש חדש/.test(q)?{}:{...prev};
 if(group)f.category=group;
 if(named.length)f.ids=named.map(p=>p.id);
 const size=q.match(/(?:مقاس|قياس|سايز|size|מידה|במידה)\s*(\d{2}|[xsml]{1,4})\b|\b([3-6]\d|xxl|xl|xs|s|m|l)\b/);
 const price=q.match(/(اقل من|تحت|لحد|حتى|بحدود|باقل من|ميزانيتي|under|below|up to|budget|עד|פחות מ)\s*(\d+)|\b(\d{3,5})\b/);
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
// Page creation is distinct from the launch of the website or company.
function historyReply(input,state={}){
 const q=norm(input),l=lang(input,state.lang);
 if(blocked.test(q)||shopping.test(q))return null;
 const page=/الصفحه|صفحت|البيج|\bpage\b|עמוד|הדף/.test(q);
 const site=/الموقع|موقعكم|ويب|\b(?:web)?site\b|אתר/.test(q);
 const store=/اسبوزا|اسپوزا|المتجر|المحل|espoza|store|shop|חנות|אספוזה/.test(q);
 const founding=/اسس|مؤسس|انشا|انعمل|تاسيس|تاسس|اسست|عمل|فتح|بلش|بدا|founder|founded|created|built|establish|launch|started|start|מייסד|הקים|הקימה|הוקם|נוסד|נוצר|פתח/.test(q);
 const when=/متي|عام|سنه|ايام|من زمان|2016|when|year|since|מתי|שנה|שנת/.test(q);
 const who=/مين|من (?:هو|هي|اسس|انشا|عمل|فتح)|مؤسس|who|founder|מייסד|מי /.test(q);
 const story=/قصه|تاريخ|history|story|סיפור|היסטוריה/.test(q);
 const follow=state.topic==='history'&&q.split(' ').length<=5&&(who||when);
 if(!((page||site||store)&&(founding||story||page&&when)||follow||/^(?:مين المؤسس|من المؤسس|who is the founder|מי המייסד)$/.test(q)))return null;
 const year={ar:'أُنشئت صفحة Espoza Fashion عام ٢٠١٦.',en:'The Espoza Fashion page was created in 2016.',he:'העמוד של Espoza Fashion נוצר בשנת 2016.'}[l];
 const founder={ar:'لا يتوفر لديّ اسم موثّق للمؤسّس.',en:'I don’t have a verified name for the founder.',he:'אין לי שם מאומת של המייסד או המייסדת.'}[l];
 const date={ar:'تاريخ إطلاق الموقع نفسه غير مؤكّد لديّ.',en:'I can’t confirm when the website itself launched.',he:'אין לי תאריך מאומת להשקת האתר עצמו.'}[l];
 const text=[who?founder:'',year,site&&when?date:''].filter(Boolean).join(' ');
 return {intent:'about',text,lang:l,cards:[],state:{lang:l,topic:'history'}};
}
function answer(input,m,d,state={},extra=m.approved||{}){
 const q=norm(input.slice(0,400)).replace(/\bdres\b/g,'dress').replace(/\bdelivry\b/g,'delivery').replace(/فستن/g,'فستان'),l=lang(input,state.lang);
 const tr=(ar,en,he)=>({ar,en,he})[l];
 const unknown=tr('لا تتوفّر لديّ معلومة مؤكدة بهذا الخصوص.','I have no verified information on that.','אין לי מידע מאומת על כך.');
 const outside=tr('أختصّ بمتجر Espoza Fashion فقط. هل أساعدكِ في اختيار قطعة أو توضيح سياسة المتجر؟','I can only help with Espoza Fashion products and store services.','אשמח לעזור רק בנושאי המוצרים והשירות של Espoza Fashion.');
 const f=filterQuery(q,d,state.filters,extra);
 let key=intent(q,m);
 if(!blocked.test(q)&&['catalog','outside','about'].includes(key)){
  const short=q.split(' ').length<=5;
  if(f.ids&&f.ids!==state.filters?.ids||short&&state.filters&&JSON.stringify(f)!==JSON.stringify(state.filters)||short&&key==='outside'&&(f.size||f.color)&&!state.filters)key='catalog';
 }
 const reply=(text,cards=[])=>({intent:key,text,cards,lang:l,state:{lang:l,filters:key==='catalog'?f:undefined}});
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
 if(key==='about')return reply(/مؤسس|اسس|صاحب|تاسيس|قصه|found|own|history|start|מייסד|הקים|בעלים|נוסד/.test(q)?unknown:tr('أهلًا بكِ في Espoza Fashion. أنا Espoza Intelligence. كيف أساعدكِ؟','Welcome to Espoza Fashion. I’m Espoza Intelligence. How may I help?','ברוכה הבאה ל־Espoza Fashion. אני Espoza Intelligence. איך אוכל לעזור?'));
 if(key!=='catalog')return reply(outside);
 if(!Object.keys(f).length)return reply(tr('ما اسم القطعة أو المقاس الذي تبحثين عنه؟','Which item or size would you like?','איזה דגם או מידה תרצי?'));
 if(!f.ids&&/(?:موديل|اسمه|اسمها|named|called|בשם)/.test(q))return reply(unknown);
 if(!f.ids&&/(?:price of|سعر|מחיר)/.test(q)&&!f.color&&!f.size&&!f.limit)return reply(unknown);
 const found=lookup(d,f,l,extra);
 if(f.occasion&&!found.length){delete f.occasion;return reply(tr('لا يتوفر تصنيف موثوق لهذه المناسبة ضمن اختياراتكِ. ما المقاس والميزانية للبحث من دون شرط المناسبة؟','No verified occasion match. Which size and budget should I check instead?','אין התאמה מאומתת לאירוע. איזו מידה ואיזה תקציב לבדוק במקום?'));}
 const cards=found.slice(0,4);
 if(!cards.length)return reply(tr('لم أجد تطابقًا مؤكّدًا. هل نجرّب بحثًا جديدًا بلون أو ميزانية مختلفة؟','No verified match. Shall we start a new search with another colour or budget?','לא נמצאה התאמה מאומתת. נתחיל חיפוש חדש בצבע או בתקציב אחר?'));
 return reply(cards.some(c=>c.unverified)?tr('اللون والمقاس مدرجان بشكل منفصل. يُرجى تأكيد توفرهما معًا قبل الاختيار.','Size and colour are listed separately. Please confirm the combination.','הצבע והמידה רשומים בנפרד. יש לוודא את השילוב.'):tr('هذه خيارات من المجموعة، بدءًا بالسعر الأقل.','Here are options from the collection, lowest price first.','הנה אפשרויות מהקולקציה, מהמחיר הנמוך לגבוה.'),cards);
}
if(typeof module!=='undefined')module.exports={answer,intent,classify,lookup,norm};
