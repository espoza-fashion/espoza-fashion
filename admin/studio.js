// All amounts crossing the work table boundary are integer agorot.
const Studio = (()=>{
 const names={
  brief:"الموجز اليومي",signals:"تحليلات المتجر",inventory:"المخزون والطلب",cod:"تحصيل التوصيل",task:"المهام",
  supplier:"المورّدون",purchase:"مسودات الشراء",content:"تقويم المحتوى",campaign:"الحملات",
  template:"قوالب الإشعارات",reply:"الردود السريعة",idea:"مختبر الأفكار",simulate:"محاكاة الربح"
 };
 const tr=key=>adminLanguage==="ar"?key:ADMIN_I18N[key]?.[adminLanguage==="en"?0:1]||key;
 const labels={draft:"مفتوح",done:"مكتمل",cancelled:"ملغى"};
 const currency=value=>value==null?"—":(value/100).toFixed(2)+" ₪";
 const cents=value=>Math.round(Number(value)*100);
 const opt=(value,name)=>'<option value="'+esc(value)+'">'+esc(name)+'</option>';
 const date=value=>new Date(value).toLocaleString(adminLanguage,{dateStyle:"short",timeStyle:"short"});
 const local=value=>new Date(Date.parse(value)-new Date(value).getTimezoneOffset()*60000).toISOString().slice(0,16);
 const product=id=>products.find(p=>p.id===id)?.name||id;
 const root=()=>$("page-studio");
 let records=[],metrics=null,seq=0,section="brief",days=1,page=0,selection=[],dirty=false;
 function clear(){
  seq++;records=[];metrics=null;selection=[];dirty=false;section="brief";days=1;page=0;
  root().replaceChildren();
 }
 function summary(list,since,until){
  const period=list.filter(o=>Date.parse(o.created_at)>=Date.parse(since)&&Date.parse(o.created_at)<=Date.parse(until));
  const sales=period.filter(o=>o.status==="completed");
  const units=new Map();
  for(const order of sales)for(const item of Array.isArray(order.items)?order.items:[]){
   if(item?.product_id&&Number(item.qty)>0)units.set(item.product_id,(units.get(item.product_id)||0)+Number(item.qty));
  }
  return {count:period.length,completed:sales.length,total:sales.reduce((a,o)=>a+cents(o.total),0),units};
 }
 function forecast(units,days){
  if(days<30||units<10)return null;
  const mean=units*7/days,margin=1.96*Math.sqrt(mean*(1+7/days));
  return [Math.max(0,Math.floor(mean-margin)),Math.ceil(mean+margin)];
 }
 function scenario(price,cost,count,overhead){return (cents(price)-cents(cost))*count-cents(overhead)}
 function table(headers,rows){
  return rows.length?'<div class="studio-scroll" tabindex="0"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>':'<p>لا توجد بيانات لهذه الفترة.</p>';
 }
 function cards(entries){
  return '<div class="studio-grid">'+entries.map(([k,v])=>'<article><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></article>').join("")+'</div>';
 }
 async function refresh(){
  const ticket=++seq;
  const who=adminAuthSession?.user.id;
  const el=root();
  if(!who)return clear();
  el.innerHTML='<p role="status">جارٍ تحديث البيانات…</p>';
  try{
   await requireAdminSession();
   const data=[];
   for(let i=0;;i+=500){
    const result=await sb.from("admin_work").select("*").order("id").range(i,i+499);
    if(result.error)throw result.error;
    data.push(...result.data);
    if(result.data.length<500)break;
   }
   const [response]=await Promise.all([sb.rpc("espoza_studio_metrics",{days}),loadOrders()]);
   if(response.error||!response.data)throw response.error;
   if(ticket!==seq||adminAuthSession?.user.id!==who)return;
   metrics=response.data;records=data;render();
  }catch{
   if(ticket!==seq)return;
   el.innerHTML='<p role="alert">تعذّر تحميل مركز العمليات. تحقق من الاتصال وصلاحيات الحساب.</p><button class="btn">إعادة المحاولة</button>';
   el.querySelector("button").onclick=refresh;
  }
 }
 function render(){
  page=0;dirty=false;
  root().innerHTML='<div class="studio-bar"><label>القسم<select id="studioSection">'+Object.entries(names).map(([k,v])=>opt(k,v)).join("")+'</select></label><label>آخر أيام<select id="studioDays">'+(section==="signals"?[1,7,30]:[1,7,30,60,90,180]).map(d=>opt(d,d)).join("")+'</select></label><button class="btn" id="studioReload">تحديث</button></div><p id="studioTime"></p><div id="studioMain"></div>';
  $("studioSection").value=section;$("studioDays").value=days;
  const confirmLeave=()=>!dirty||confirm(tr("تجاهل التعديلات غير المحفوظة؟"));
  $("studioSection").onchange=e=>{
   if(!confirmLeave()){e.target.value=section;return}
   section=e.target.value;
   if(section==="signals"&&days>30){days=30;refresh()}else if(section==="inventory"&&days===1){days=30;refresh()}else render();
  };
  $("studioDays").disabled=!["brief","inventory","signals"].includes(section);
  $("studioDays").onchange=e=>{days=Number(e.target.value);refresh()};
  $("studioReload").onclick=()=>{if(confirmLeave())refresh()};
  $("studioTime").innerHTML="<span>آخر تحديث</span> • "+esc(date(metrics.until));
  const main=$("studioMain");
  if(section==="signals")return signals(main);
  if(section==="simulate")return simulate(main);
  if(section==="brief"||section==="inventory")return insights(main);
  main.innerHTML='<div class="studio-columns"><div id="studioEditor"></div><div><div class="studio-bar"><input type="search" id="studioQuery" placeholder="بحث بالعنوان" aria-label="بحث بالعنوان"><select aria-label="الحالة" id="studioState">'+opt("","كل الحالات")+Object.entries(labels).map(([k,v])=>opt(k,v)).join("")+'</select></div><div id="studioList"></div></div></div>';
  $("studioQuery").oninput=$("studioState").onchange=()=>{page=0;list()};
  list();edit();
 }
 async function signals(main){
  main.textContent="…";
  try{
   const {data,error}=await sb.rpc("espoza_shop_insights",{days});
   if(error||!data)throw Error();
   if(!main.isConnected)return;
   const groups=data.groups||[],f=data.funnel;
   const values=new Map(groups.map(g=>[g.event+":"+g.label,g.n]));
   const count=(event,key)=>values.get(event+":"+key)||0;
   const rate=(n,total)=>total?(100*n/total).toFixed(1)+"%":"—";
   const sections={catalog:"الكتالوج",filters:"الفلاتر",categories:"الأقسام",gallery:"نافذة المنتج"};
   const terms={dress:"فستان",set:"طقم",jacket:"جاكيت",pants:"بنطلون",shirt:"قميص",skirt:"تنورة",black:"أسود",white:"أبيض",red:"أحمر",blue:"أزرق",green:"أخضر",other:"أخرى"};
   const term=k=>adminLanguage==="ar"?terms[k]:k;
   const search=groups.filter(g=>g.event==="search");
   main.innerHTML='<p>'+esc(date(data.since))+' – '+esc(date(data.until))+'</p><p>جلسات موافقة فقط. أول تفاعل لكل فئة في الجلسة. لا تُستخدم هذه الأرقام للمحاسبة.</p>'+
    '<h3>مسار الشراء بالترتيب</h3>'+table(["المرحلة","الجلسات","من المرحلة السابقة"],[
     ["الزيارة",f.visits,"—"],["عرض المنتج",f.views,rate(f.views,f.visits)],["السلة",f.carts,rate(f.carts,f.views)],
     ["الدفع",f.checkouts,rate(f.checkouts,f.carts)],["تأكيد الطلب",f.orders,rate(f.orders,f.checkouts)]])+
    '<h3>البحث المؤكد بمفتاح الإدخال</h3>'+table(["الفئة","جلسات البحث","بلا نتائج"],search.map(g=>[term(g.label),g.n,count("empty",g.label)]))+
    '<h3>فرص تحسين البحث</h3><p>راجع الفئات التي لم تظهر لها نتائج في خمس جلسات على الأقل ونصف جلسات بحثها أو أكثر.</p>'+
    table(["الفئة","بلا نتائج","النسبة","قوة العينة"],search.filter(g=>g.label!=="other"&&count("empty",g.label)>=5&&count("empty",g.label)*2>=g.n).map(g=>[term(g.label),count("empty",g.label),rate(count("empty",g.label),g.n),g.n>=30?"30+":"5–29"]))+
    '<h3>تفاعل المنتجات</h3>'+table(["المنتج","مشاهدة","إضافة للسلة"],groups.filter(g=>g.event==="view").map(g=>[product(g.label),g.n,count("cart",g.label)]))+
    '<h3>النقرات حسب المنطقة</h3>'+cards(groups.filter(g=>g.event==="zone").map(g=>[sections[g.label],g.n]));
  }catch{main.textContent="تعذّر تحميل التحليلات. أعد المحاولة."}
 }
 function insights(main){
  const s=summary(orders,metrics.since,metrics.until),d=metrics.delivery;
  main.innerHTML='<p>'+esc(date(metrics.since))+' – '+esc(date(metrics.until))+' • <span>حسب تاريخ إنشاء الطلب وحالته عند التحديث</span></p>';
  if(section==="brief"){
   main.innerHTML+=cards([["الطلبات",s.count],["المسلّمة",s.completed],["قيمة المسلّم شاملة التوصيل",currency(s.total)],["مهام متأخرة الآن",records.filter(r=>r.kind==="task"&&r.state==="draft"&&Date.parse(r.due_at)<Date.now()).length]])+
   '<h3>أداء التوصيل • سجل الحالات حسب أول شحن في الفترة</h3>'+cards([["شُحن",d.shipped],["تم التسليم حتى الآن",d.delivered],["نسبة التسليم",d.shipped?(100*d.delivered/d.shipped).toFixed(1)+"%":"—"],["متوسط الساعات",d.hours==null?"—":Number(d.hours).toFixed(1)]])+
   '<h3>الأكثر طلباً من القطع المسلّمة</h3>'+table(["المنتج","القطع"],[...s.units].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([id,n])=>[product(id),n]));
   return;
  }
  const demand=metrics.demand||[];
  const sizes=new Map();
  for(const row of productSizes){
   if(row.stock==null)continue;
   sizes.set(row.product_id,(sizes.get(row.product_id)||0)+Number(row.stock));
  }
  const stocked=products.filter(p=>p.is_active&&sizes.get(p.id)>0);
  main.innerHTML+='<h3>طلبات انتظار التوفر حسب المقاس واللون</h3>'+table(["المنتج","المقاس","اللون","الطلبات","بانتظار التواصل"],demand.map(r=>[product(r.product_id),r.size,r.color,r.requests,r.pending]))+
  '<h3>مخزون بلا مبيعات مسلّمة في الفترة</h3><p>يشمل المنتجات الموجودة طوال الفترة ذات رصيد مقاسات موجب في آخر تحميل للكتالوج.</p>'+table(["المنتج","الرصيد"],stocked.filter(p=>Date.parse(p.created_at)<=Date.parse(metrics.since)&&!s.units.has(p.id)).map(p=>[p.name,sizes.get(p.id)]))+
  '<h3>تقدير الطلب للأيام السبعة المقبلة</h3><p>نطاق تقريبي بافتراض معدل ثابت وتوزيع بواسون. الحد الأدنى 30 يوماً و10 قطع مسلّمة للمنتج. لا يأخذ المواسم أو فترات النفاد بالحسبان.</p>'+
  table(["المنتج","قطع مسلّمة","النطاق التقديري"],[...s.units].filter(([,n])=>forecast(n,days)).map(([id,n])=>[product(id),n,forecast(n,days).join(" – ")]));
 }
 function simulate(main){
  main.innerHTML='<h3>محاكاة الربح قبل الضرائب</h3><p>افتراضات محلية بالشيكل، دون تغيير الأسعار أو التكاليف المسجلة.</p><form class="studio-grid">'+["سعر البيع","تكلفة الوحدة","عدد القطع","المصاريف الثابتة"].map((name,i)=>'<label>'+name+'<input type="number" required min="0" max="100000" step="'+(i===2?1:0.01)+'"></label>').join("")+'</form><output aria-live="polite"></output>';
  const f=main.querySelector("form");
  f.onsubmit=e=>e.preventDefault();
  f.oninput=()=>main.querySelector("output").textContent=f.checkValidity()?currency(scenario(...[...f.elements].map(x=>x.valueAsNumber))):"—";
 }
 function list(){
  const q=$("studioQuery").value.trim().toLowerCase(),state=$("studioState").value;
  selection=records.filter(r=>r.kind===section&&(!state||r.state===state)&&r.title.toLowerCase().includes(q))
   .sort((a,b)=>a.due_at&&b.due_at?Date.parse(a.due_at)-Date.parse(b.due_at):Date.parse(b.updated_at)-Date.parse(a.updated_at));
  const box=$("studioList");
  box.innerHTML=selection.slice(page*8,page*8+8).map((r,i)=>'<button type="button" data-row="'+i+'"><strong translate="no">'+esc(r.title)+'</strong><span>'+"<span>"+esc(labels[r.state])+"</span>"+' · '+esc(date(r.due_at||r.updated_at))+'</span></button>').join("")||'<p>لا توجد سجلات مطابقة.</p>';
  box.querySelectorAll("[data-row]").forEach(b=>b.onclick=()=>{if(!dirty||confirm(tr("تجاهل التعديلات غير المحفوظة؟")))edit(selection[page*8+Number(b.dataset.row)])});
  for(const [delta,name] of [[-1,"السابق"],[1,"التالي"]]){
   const b=document.createElement("button");b.textContent=name;b.className="btn";b.disabled=delta<0?!page:(page+1)*8>=selection.length;b.onclick=()=>{page+=delta;list()};box.append(b);
  }
 }
 function edit(row){
  dirty=false;
  const kind=section,area=$("studioEditor"),id=row?.id||crypto.randomUUID();
  const multilingual=["reply","content","template"].includes(kind);
  const select=(name,title,options)=>'<label>'+title+'<select name="'+name+'" required>'+opt("","اختر…")+options+'</select></label>';
  const input=(name,title,type="text",attrs="")=>'<label>'+title+'<input required name="'+name+'" type="'+type+'" '+attrs+'></label>';
  const memo=(name,title,required=false)=>'<label>'+title+'<textarea name="'+name+'" maxlength="2000" rows="3" dir="auto" '+(required?"required":"")+'></textarea></label>';
  const moneyLabels={cod:"المحصّل فعلياً",supplier:"تكلفة الوحدة المرجعية",purchase:"إجمالي التكلفة",campaign:"سقف الميزانية",idea:"التكلفة المقدّرة"};
  let fields=input("title",kind==="template"?"عنوان الإشعار":"العنوان","text",'maxlength="120"');
  if(kind==="template")fields+='<label>صورة الاختبار<select name="picture">'+opt("","بدون صورة")+opt("images/hero/48305C0F-CD76-4B77-9D96-C6111E85F75E-960.webp","1 · Espoza")+opt("images/hero/79C51F28-701D-4767-B2A2-03ED51F5663B-960.webp","2 · Espoza")+opt("images/hero/A85B3134-5035-43F8-9F98-266188B138E1-960.webp","3 · Espoza")+ '</select></label><img hidden alt="" width="240" style="max-width:100%;border-radius:10px">';
  if(kind==="task")fields+=select("assignee","المسؤول",metrics.admins.map(a=>opt(a,a===adminAuthSession.user.id?"أنا":a)).join(""));
  if(["task","content","campaign"].includes(kind))fields+=input("due_at",tr("الموعد بتوقيت الجهاز")+" • "+Intl.DateTimeFormat().resolvedOptions().timeZone,"datetime-local");
  if(kind==="purchase")fields+=select("supplier_id","المورّد",records.filter(r=>r.kind==="supplier"&&r.state!=="cancelled").map(r=>opt(r.id,r.title)).join(""))+input("quantity","الكمية","number",'min="1" max="100000"');
  if(["content","purchase"].includes(kind))fields+=select("product_id","المنتج",products.map(p=>opt(p.id,p.name)).join(""));
  if(kind==="cod")fields+=select("order_id","طلب مسلّم • المبلغ المتوقع قبل التسويات",orders.filter(o=>o.status==="completed"&&(row?row.order_id===o.id:!records.some(r=>r.order_id===o.id))).map(o=>opt(o.id,o.id.slice(0,8)+" · "+currency(cents(o.total)))).join(""));
  if(moneyLabels[kind])fields+=input("amount",moneyLabels[kind]+" ₪","number",'min="0" step="0.01" max="9999999999.99"');
  fields+=memo("body",multilingual?"النص العربي":kind==="idea"?"المشكلة والدليل والحل المقترح":"ملاحظات",multilingual||kind==="idea");
  if(multilingual)fields+=memo("english","English")+memo("hebrew","עברית");
  fields+=select("state","الحالة",Object.entries(labels).map(([k,v])=>opt(k,v)).join(""));
  area.innerHTML='<form><h3>'+esc(names[kind])+'</h3><p>حفظ داخلي فقط. لا نشر أو إرسال أو صرف تلقائي. لا تضع بيانات حساسة.</p>'+fields+
   (multilingual?'<label>لغة المعاينة<select name="previewLang"><option value="body">العربية</option><option value="english">English</option><option value="hebrew">עברית</option></select></label>':'')+
   '<output translate="no" dir="auto"></output><div class="studio-bar"><button class="btn primary" type="submit">حفظ</button><button type="button" class="btn" id="studioNew">جديد</button>'+
   (kind==="template"?'<button type="button" id="studioTest" class="btn">إرسال اختبار لهذا الجهاز</button>':"")+
   (multilingual?'<button type="button" id="studioCopy" class="btn">نسخ النص</button>':"")+'</div><p role="status"></p></form>';
  const f=area.querySelector("form"),field=k=>f.elements.namedItem(k),status=f.querySelector('[role="status"]');
  for(const [k,v] of Object.entries(row||{}))if(field(k)&&v!=null)field(k).value=k==="due_at"?local(v):v;
  if(field("amount")&&row)field("amount").value=(row.agorot/100).toFixed(2);
  if(row&&kind==="cod")field("order_id").disabled=true;
  field("state").value=row?.state||"draft";
  const copy=()=>field(field("previewLang").value).value.trim();
  function preview(){
   let text="";
   if(kind==="template"){
    const picture=f.querySelector("img");picture.hidden=!field("picture").value;
    if(!picture.hidden)picture.src="../"+field("picture").value;
   }
   if(multilingual)text=field("title").value+"\n"+(copy()||"لا يوجد نص بهذه اللغة.");
   if(kind==="cod"){
    const order=orders.find(o=>o.id===field("order_id").value);
    if(order&&field("amount").value)text=tr("الفرق عن قيمة الطلب")+" • "+currency(cents(field("amount").value)-cents(order.total));
   }
   f.querySelector("output").textContent=text;
  }
  preview();f.oninput=e=>{if(e.target.name!=="previewLang")dirty=true;preview()};
  $("studioNew").onclick=()=>{if(!dirty||confirm(tr("تجاهل التعديلات غير المحفوظة؟")))edit()};
  if(multilingual)$("studioCopy").onclick=async()=>{
   if(!copy())return;
   try{await navigator.clipboard.writeText(copy());status.textContent="تم النسخ."}catch{status.textContent="تعذّر النسخ. حدد النص يدوياً."}
  };
  if(kind==="template")$("studioTest").onclick=async e=>{
   const b=e.currentTarget,title=field("title").value.trim(),body=copy();
   if(!title||!body||body.length>240){status.textContent="يلزم عنوان ونص من 1 إلى 240 حرفاً للاختبار.";return}
   b.disabled=true;
   try{
    if(!orderNotificationsEnabled())throw Error();
    const session=await requireAdminSession();
    const device=await (await getAdminPushRegistration()).pushManager.getSubscription();
    if(!device)throw Error();
    const result=await callAdminPush({action:"test",endpoint:device.endpoint,preview:{title,body,image:field("picture").value}},session);
    if(!result.sent)throw Error();
    status.textContent="قبلت خدمة الإشعارات الاختبار لهذا الجهاز.";
   }catch{status.textContent="تعذّر الاختبار. تحقق من تفعيل الإشعارات على هذا الجهاز."}
   finally{b.disabled=false}
  };
  f.onsubmit=async e=>{
   e.preventDefault();
   const values=Object.fromEntries(new FormData(f));delete values.previewLang;delete values.picture;
   if("amount" in values){values.agorot=cents(values.amount);delete values.amount}
   if(values.due_at)values.due_at=new Date(values.due_at).toISOString();
   if(values.quantity)values.quantity=Number(values.quantity);
   const submit=f.querySelector('[type="submit"]');submit.disabled=true;
   const ticket=seq;
   try{
    await requireAdminSession();
    if(ticket!==seq||!f.isConnected)return;
    const api=sb.from("admin_work");
    const result=await (row?api.update(values).eq("id",id).eq("revision",row.revision):api.insert({...values,id,kind})).select().single();
    if(ticket!==seq||!f.isConnected)return;
    if(result.error||!result.data)throw Error();
    records=[result.data,...records.filter(r=>r.id!==id)];
    page=0;list();edit(result.data);
    toast("تم الحفظ.","ok");
   }catch{status.textContent="تعذّر الحفظ. تحقق من الاتصال والحقول أو حدّث القائمة إذا تغير السجل."}
   finally{submit.disabled=false}
  };
 }
 function open(){if(!root().children.length)refresh()}
 return {open,clear,summary,forecast,scenario};
})();
