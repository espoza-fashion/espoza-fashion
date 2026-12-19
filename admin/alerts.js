const AlertCenter=(()=>{
 const rules={reminder:"تذكير في الموعد",orders:"طلبات جديدة",low:"مقاسات برصيد قطعتين أو أقل",tasks:"مهام متأخرة"};
 const states={ready:"مجدول",pending:"بانتظار اعتماد المالك",claimed:"قيد الإرسال",waiting:"بانتظار خدمة الإرسال",accepted:"قبله المزوّد",partial:"قبول جزئي",failed:"تعذّر الإرسال",unknown:"لم يتأكد الإرسال",skipped:"لم يتحقق الشرط",cancelled:"ملغى"};
 const issues={dispatch:"تعذّر الاتصال",provider:"رفض المزوّد",no_confirmation:"توقف التكرار لمنع إرسال مكرر",expired:"انتهى موعد الاعتماد",permission:"انتهت الصلاحية",no_subscribers:"لا يوجد جهاز مشترك"};
 const el=id=>document.getElementById(id);
 const clock=d=>new Date(d).toLocaleString(adminLanguage,{dateStyle:"short",timeStyle:"short"});
 let generation=0;
 function clear(){generation++;el("page-alerts").replaceChildren()}
 async function call(op,job,config){
  const {data,error}=await sb.rpc("espoza_alert_control",{op,job,config});
  if(error||!data)throw Error();
  return data;
 }
 async function open(){
  clear();
  if(!adminAuthSession)return;
  const version=generation;
  const root=el("page-alerts");
  root.innerHTML='<div class="studio-bar"><h2>الأتمتة وتنبيهات الإدارة</h2><button class="btn" id="alertsRefresh">تحديث</button></div><p id="alertService" role="status"></p><div id="alertCounts" class="studio-grid"></div><p>إشعارات الإدارة في آخر 30 يوماً، شاملة الاختبارات. القبول من المزوّد لا يثبت القراءة.</p>'+
  '<div class="studio-columns"><form id="alertForm" class="alert-form"><h3>قاعدة لمرة واحدة</h3><label>عنوان داخلي<input name="title" maxlength="100" required></label>'+
  '<label>الموعد • '+esc(Intl.DateTimeFormat().resolvedOptions().timeZone)+'<input name="due" type="datetime-local" required></label>'+
  '<label>الشرط<select name="rule">'+Object.entries(rules).map(([k,v])=>'<option value="'+k+'">'+esc(v)+'</option>').join("")+'</select></label>'+
  '<label id="alertLimit" hidden>الحد الأدنى<input type="number" name="threshold" min="1" max="99999" step="1" value="1" required></label>'+
  '<label>الجمهور<select name="audience"><option value="mine">أجهزتي المشتركة فقط</option><option value="team">أجهزة الإدارة بعد اعتماد المالك</option></select></label>'+
  '<ol id="alertSteps"></ol><div class="studio-bar"><button type="button" class="btn" id="testRule">اختبار الشرط الآن</button><button class="btn primary" id="saveRule" disabled>حفظ الجدولة</button></div><p role="status" id="alertResult"></p></form>'+
  '<section><h3>سجل آخر 100 قاعدة</h3><select id="jobFilter" aria-label="حالة القاعدة"><option value="">كل الحالات</option><option value="pending">بانتظار الاعتماد</option><option value="failed">الحالات التي تحتاج متابعة</option><option value="ready">المجدولة</option></select><div id="alertJobs"></div></section></div>';
  const form=el("alertForm"),field=n=>form.elements.namedItem(n),status=el("alertResult"),test=el("testRule"),save=el("saveRule");
  let jobs=[],owner=false,token=crypto.randomUUID(),passed="",busy=false,revision=0;
  function read(){
   return {title:field("title").value.trim(),due:field("due").value?new Date(field("due").value).toISOString():null,rule:field("rule").value,threshold:Number(field("threshold").value),team:field("audience").value==="team"};
  }
  function outline(){
   save.disabled=true;passed="";token=crypto.randomUUID();status.textContent="";
   const always=field("rule").value==="reminder";el("alertLimit").hidden=always;
   if(always)field("threshold").value="1";
   const d=read();
   const steps=[d.due?clock(d.due):"حدّد الموعد",rules[d.rule]+(always?"":" ≥ "+d.threshold),d.team?"اعتماد المالك ثم تنبيه الإدارة":"تنبيه أجهزتي"];
   el("alertSteps").innerHTML=steps.map(x=>"<li>"+esc(x)+"</li>").join("");
  }
  form.oninput=outline;outline();
  test.onclick=async()=>{
   if(!form.reportValidity()||busy)return;
   const cfg=read(),snapshot=JSON.stringify(cfg);
   if(!cfg.title||Date.parse(cfg.due)<=Date.now()){status.textContent="اختر عنواناً وموعداً مستقبلياً.";return}
   test.disabled=true;
   try{
    const result=await call("test",null,cfg);
    if(snapshot!==JSON.stringify(read())||generation!==version)return;
    passed=snapshot;save.disabled=false;
    status.textContent=(result.pass?"الشرط متحقق الآن":"الشرط غير متحقق الآن")+" • "+result.matched+" • سيُفحص مجدداً في الموعد.";
   }catch{status.textContent="فشل اختبار الشرط. لم يتم الحفظ."}
   finally{test.disabled=false}
  };
  form.onsubmit=async e=>{
   e.preventDefault();
   const cfg=read();
   if(busy||passed!==JSON.stringify(cfg)||Date.parse(cfg.due)<=Date.now())return;
   busy=true;Array.from(form.elements).forEach(c=>c.disabled=true);
   try{
    await call("save",token,cfg);
    if(version!==generation)return;
    form.reset();outline();status.textContent=cfg.team?"بانتظار اعتماد المالك":"تمت الجدولة";
    await reload();
   }catch{status.textContent="تعذّر تأكيد الحفظ. حدّث السجل قبل إعادة المحاولة."}
   finally{busy=false;Array.from(form.elements).forEach(c=>c.disabled=false);save.disabled=!passed}
  };
  function render(){
   const box=el("alertJobs");box.replaceChildren();
   const filter=el("jobFilter").value;
   for(const j of jobs.filter(x=>!filter||(filter==="failed"?["unknown","failed","partial"].includes(x.state):x.state===filter))){
    const article=document.createElement("article");
    article.innerHTML='<strong translate="no">'+esc(j.title)+'</strong><p>'+esc(states[j.state])+' · '+esc(clock(j.due_at))+'</p><p>'+esc(rules[j.rule])+' ≥ '+esc(j.threshold)+' · '+(j.team?"الإدارة":"خاص")+'</p><small>محاولات الجدولة '+esc(j.attempts)+' · مدة التنفيذ '+esc(j.duration_ms??"—")+' ms</small>';
    if(j.issue){const issue=document.createElement("p");issue.textContent=issues[j.issue]||"—";article.append(issue)}
    const add=(action,label)=>{
     const b=document.createElement("button");b.className="btn";b.textContent=label;
     b.onclick=async()=>{
      if(!confirm(label+"؟"))return;
      b.disabled=true;
      try{await call(action,j.id,null);if(version===generation)await reload()}
      catch{b.disabled=false;status.textContent="الإجراء غير متاح. تحقق من الصلاحية وحالة القاعدة."}
     };
     article.append(b);
    };
    if(owner&&j.state==="pending")add("approve","اعتماد");
    if((j.mine||owner)&&["ready","pending","waiting"].includes(j.state))add("cancel","إلغاء الجدولة");
    box.append(article);
   }
   if(!box.children.length)box.textContent="لا توجد سجلات مطابقة.";
  }
  async function reload(){
   const request=++revision;
   const info=el("alertService");info.textContent="…";
   try{
    const result=await call("list",null,null);
    if(generation!==version||request!==revision)return;
    owner=result.owner;jobs=result.jobs||[];
    info.textContent=(result.scheduled?"المجدول نشط":"المجدول غير متاح")+" · "+clock(result.checked_at);
    const m=result.counts;
    el("alertCounts").innerHTML=[["المحاولات",m.attempts],["القبول",m.accepted],["النقرات",m.clicked],["الفشل",m.failed]].map(([k,v])=>'<article><span>'+k+'</span><strong>'+esc(v)+'</strong></article>').join("");
    render();
   }catch{info.textContent="تعذّر تحديث السجل. تحقق من الاتصال."}
  }
  el("jobFilter").onchange=render;el("alertsRefresh").onclick=reload;
  await reload();
 }
 return {open,clear};
})();
