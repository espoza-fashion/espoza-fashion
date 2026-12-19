"use strict";

const financialLabels=[
  ["sales","إجمالي المبيعات","المبلغ المستحق بعد الخصومات وقبل الاسترداد"],
  ["net","صافي المبيعات","المبيعات ناقص الاستردادات المسجّلة"],
  ["refunds","قيمة المرتجعات","المبالغ المستردة فعليًا"],
  ["average_order","متوسط قيمة الطلب","الطلبات المكتملة قبل الاسترداد"],
  ["completed_orders","طلبات مكتملة"],
  ["exchanges","طلبات التبديل"],
  ["cancelled","طلبات ملغاة"],
  ["returns","طلبات مرجعة"],
  ["discounts","خصومات الطلبات المكتملة"],
];
const financialAmounts=new Set(["sales","net","refunds","average_order","discounts"]);

function operationsText(value){
  return ADMIN_I18N[value]?.[adminLanguage==="en"?0:adminLanguage==="he"?1:2]||value;
}

function formatOperationsValue(key,value){
  if(value==null)return "—";
  const options=financialAmounts.has(key)?{style:"currency",currency:"ILS"}:{maximumFractionDigits:0};
  return new Intl.NumberFormat(adminLanguage,options).format(value);
}

function renderOperationsFinancials(data){
  const cards=financialLabels.map(([key,label,note])=>{
    const value=data[key],previous=data.comparison?.[key];
    return `<article class="stat-card"><div class="stat-label">${esc(operationsText(label))}</div>
      <strong class="stat-value">${esc(formatOperationsValue(key,value))}</strong>
      ${note?`<div class="stat-note">${esc(operationsText(note))}</div>`:""}
      ${previous!=null?`<div class="stat-note operations-previous">${esc(operationsText("الفترة السابقة"))}: ${esc(formatOperationsValue(key,previous))}</div>`:""}
    </article>`;
  }).join("");
  $("operationsCards").innerHTML=cards;
  animateFinancialCards(data);
  $("commerceReportCards").innerHTML=cards;
  $("operationsPeriod").textContent=$("commerceFrom").value+" ← "+$("commerceTo").value+" · بتوقيت فلسطين";
  const channels={instagram:"Instagram",facebook:"Facebook",whatsapp:"WhatsApp",tiktok:"TikTok",snapchat:"Snapchat",google:"Google",direct:"مباشر",other:"أخرى",unattributed:"غير مسجّل"};
  $("operationsCampaigns").innerHTML=(data.sources||[]).map(row=>
    `<tr><td>${esc(channels[row.channel]||row.channel)}</td><td dir="auto">${esc(row.campaign||"—")}</td>
    <td>${esc(formatOperationsValue("completed_orders",row.orders))}</td><td>${esc(formatOperationsValue("sales",row.sales))}</td></tr>`
  ).join("")||'<tr><td colspan="4" class="empty">لا توجد مبيعات مكتملة في الفترة.</td></tr>';
  drawOperationsChart(data);
}

function drawOperationsChart(data){
  const current=data?.days||[];
  const previous=data?.comparison?.days||[];
  const target=$("operationsChart");
  const metric=$("operationsMetric").value;
  const values=[...current,...previous].map(row=>Number(row[metric])||0);
  const scale=Math.max(1,...values.map(Math.abs));
  const bar=(row,style)=>{
    const value=Number(row?.[metric])||0;
    return `<i class="${style} ${value<0?"negative":""}" style="--bar-height:${Math.abs(value)/scale*48}%"></i>`;
  };
  target.innerHTML=current.map((row,i)=>{
    const comparison=previous[i];
    const label=`${row.report_day}: ${formatOperationsValue(metric,row[metric])} · ${comparison?.report_day||""}: ${formatOperationsValue(metric,comparison?.[metric])}`;
    return `<button type="button" class="operations-bar" aria-label="${esc(label)}" data-chart-summary="${esc(label)}">
      <span class="operations-bar-pair">${bar(row,"current")}${bar(comparison,"prior")}</span>
      <small>${esc(row.report_day.slice(5))}</small></button>`;
  }).join("");
  $("operationsChartDetail").textContent=current.length?"مرّري المؤشر أو اختاري يومًا لعرض القيم.":"لا توجد فترة معروضة.";
}

function renderOrderOperations(order,details){
  const panel=$("orderOperations");
  const form=$("orderAdjustmentForm");
  form.reset();
  form.dataset.order=order.id;
  delete form.dataset.adjustment;
  $("adjustmentStatus").textContent="";
  form.hidden=order.status!=="completed"&&!details?.history?.some(row=>row.status==="completed");
  const statuses={...STATUS_LABEL,processing:STATUS_LABEL.preparing,returned:"تم تسجيل مرتجع",exchanged:"تم تسجيل تبديل"};
  $("adminOrderTimeline").innerHTML=(details?.history||[]).map(row=>
    `<li>${esc(statuses[row.status]||row.status)} · ${esc(fmtDate(row.changed_at))}
      ${row.note?`<span dir="auto">${esc(row.note)}</span>`:""}</li>`).join("");
  $("orderAdjustmentHistory").innerHTML=(details?.adjustments||[]).map(row=>
    `<li>${row.kind==="return"?"مرتجع":"تبديل"} · ${esc(formatOperationsValue("refunds",row.refund))} · ${esc(fmtDate(row.recorded_at))}
      ${row.note?`<span dir="auto">${esc(row.note)}</span>`:""}</li>`).join("");
  panel.hidden=false;
}

async function saveOrderAdjustment(event){
  event.preventDefault();
  const form=event.currentTarget;
  const submit=form.querySelector("button");
  if(submit.disabled)return;
  const values=new FormData(form);
  const order=form.dataset.order;
  const refund=Number(values.get("refund"));
  const request=JSON.stringify([order,values.get("kind"),refund,values.get("note")]);
  const savedRequest=form.dataset.adjustment?JSON.parse(form.dataset.adjustment):null;
  const id=savedRequest?.request===request?savedRequest.id:crypto.randomUUID();
  form.dataset.adjustment=JSON.stringify({request,id});
  submit.disabled=true;
  try{
    await requireAdminSession();
    const {error}=await sb.rpc("espoza_add_order_adjustment",{
      p_id:id,p_order_id:order,p_kind:values.get("kind"),p_refund:refund,p_note:values.get("note")
    });
    if(error)throw error;
    if($("adminOrderDialog").open&&form.dataset.order===order){
      await openAdminOrder(order);
      $("adjustmentStatus").textContent="تم تسجيل العملية.";
    }
    loadCommerceReport();
  }catch(error){
    if(form.dataset.order===order)$("adjustmentStatus").textContent=friendlyError(error);
  }finally{submit.disabled=false;}
}

const crmStages={new:"جديدة",active:"نشطة",vip:"VIP",follow_up:"للمتابعة"};
let crmProfiles=new Map();
let crmAvailable=false;
function setCrmProfiles(result){
  crmAvailable=!result.error;
  crmProfiles=new Map((result.data||[]).map(row=>[row.customer_id,row]));
  $("crmStatus").textContent=crmAvailable?"":"تعذّر تحميل بيانات المتابعة.";
}
function matchesCrmFilter({u,p}){
  const query=$("crmSearch").value.trim().toLowerCase();
  const filter=$("crmStageFilter").value;
  const stage=p?.id?(crmProfiles.get(p.id)?.stage||"new"):"";
  return (!filter||stage===filter)&&(!query||[p?.name,p?.email,p?.phone,u?.email].some(value=>String(value||"").toLowerCase().includes(query)));
}
function crmCustomerCell(profile){
  if(!profile?.id||!crmAvailable)return "—";
  return `<button type="button" class="btn sm" data-edit-crm="${esc(profile.id)}">${crmStages[crmProfiles.get(profile.id)?.stage||"new"]}</button>`;
}
function openCrmProfile(id){
  const record=customerProfiles.find(profile=>profile.id===id);
  if(!record||!crmAvailable)return;
  const crm=crmProfiles.get(id);
  openSimpleModal("متابعة العميلة",`<p dir="auto">${esc(record.name||"—")}</p>
    <div class="operations-form"><label>المرحلة<select id="crmEditStage" class="text-input">${Object.entries(crmStages).map(([key,label])=>
      `<option value="${key}" ${(crm?.stage||"new")===key?"selected":""}>${label}</option>`).join("")}</select></label>
    <label>ملاحظة داخلية<textarea id="crmEditNote" class="text-input" maxlength="2000">${esc(crm?.note||"")}</textarea></label>
    <button class="btn primary" id="crmSave" type="button">حفظ المتابعة</button></div><p id="crmEditStatus" role="status"></p>`);
  $("crmSave").addEventListener("click",async event=>{
    const button=event.currentTarget;
    const status=$("crmEditStatus");
    const data={customer_id:id,stage:$("crmEditStage").value,note:$("crmEditNote").value.trim()};
    button.disabled=true;
    try{
      await requireAdminSession();
      const {error}=await sb.from("admin_crm_profiles").upsert(data,{onConflict:"customer_id"});
      if(error)throw error;
      crmProfiles.set(id,data);
      renderCustomers();
      if(status.isConnected)status.textContent="تم حفظ المتابعة.";
    }catch(error){if(status.isConnected)status.textContent=friendlyError(error);}
    finally{button.disabled=false;}
  });
}

const seasonNames={base:"التصميم الأساسي",christmas:"الكريسماس",fitr:"عيد الفطر",adha:"عيد الأضحى"};
let adminSeasonSettings;
let seasonBusy=false;
function renderSeasonEditor(name){
  const form=$("seasonForm");
  const template=adminSeasonSettings.templates[name];
  form.elements.template.value=name;
  form.elements.color.value=template.color;
  form.elements.background.value=template.background;
  form.elements.backgroundFile.value="";
  for(const language of ["ar","en","he"])form.elements[language].value=template.messages[language];
  form.elements.ornaments.checked=template.ornaments;
  form.elements.motion.checked=template.motion;
}
function renderSeasonState(){
  $("seasonActive").textContent=operationsText("القالب النشط")+": "+operationsText(seasonNames[adminSeasonSettings.active]);
  for(const button of $("seasonChoices").querySelectorAll("[data-season]")){
    const active=button.dataset.season===adminSeasonSettings.active;
    button.classList.toggle("primary",active);
    button.setAttribute("aria-pressed",String(active));
  }
}
function lockSeasonEditor(locked){
  for(const element of document.querySelectorAll("#seasonChoices button,#seasonForm input,#seasonForm select,#seasonForm button"))element.disabled=locked;
}
async function loadSeasonSettings(){
  if(!adminAuthSession||seasonBusy)return;
  lockSeasonEditor(true);
  try{
    const {data,error}=await sb.from("store_settings").select("value").eq("key","espoza_seasons").maybeSingle();
    if(error)throw error;
    adminSeasonSettings=EspozaSeasons.normalize(data?.value);
    renderSeasonState();
    renderSeasonEditor(adminSeasonSettings.active);
    $("seasonStatus").textContent="";
  }catch(error){$("seasonStatus").textContent=friendlyError(error);}
  finally{lockSeasonEditor(!adminSeasonSettings);}
}
async function changeSeason(status,makeChange){
  if(!adminSeasonSettings||seasonBusy)return;
  seasonBusy=true;
  lockSeasonEditor(true);
  try{
    await requireAdminSession();
    const change=await makeChange();
    const {data,error}=await sb.rpc("espoza_save_season",change);
    if(error)throw error;
    adminSeasonSettings=EspozaSeasons.normalize(data);
    renderSeasonState();
    status.textContent="تم الحفظ.";
  }catch(error){status.textContent=friendlyError(error);}
  finally{seasonBusy=false;lockSeasonEditor(false);}
}

async function checkServiceUrl(url,method){
  try{
    const response=await fetch(url,{method,cache:"no-store",signal:AbortSignal.timeout(6500)});
    return {status:response.status,headers:response.headers};
  }catch{return null;}
}
if(typeof document!=="undefined")document.addEventListener("change",event=>{
  if(event.target.id==="adminLanguageSelect"&&currentPage==="integrations")loadIntegrations();
});

function notificationRows(summary,locale){
  const [unavailable,paused,missing,ready,pending,accepted,failed]=({
    ar:["تعذّر الفحص","الجدولة متوقفة","ربط الإرسال مفقود","الجدولة والربط موجودان","معلّقة","قبلها المزوّد","فشلت"],
    he:["הבדיקה נכשלה","התזמון כבוי","חסר חיבור לשליחה","תזמון וחיבור קיימים","בהמתנה","התקבלו אצל הספק","נכשלו"],
    en:["Check unavailable","Schedule paused","Dispatch link missing","Schedule and link present","Pending","Accepted by provider","Failed"]
  })[locale];
  return [["telegram","Telegram"],["email","Resend"]].map(([key,title])=>{
    const row=summary?.channels?.[key];
    if(!row)return [title,unavailable,"—"];
    const status=!summary.scheduled?paused:!summary.linked?missing:ready;
    return [title,status,[pending+" "+row.pending,accepted+" "+row.accepted,failed+" "+row.failed].join(" · ")];
  });
}

async function loadIntegrations(){
  if(!adminAuthSession)return;
  const actor=adminAuthSession.user.id;
  const button=$("refreshIntegrationHealth");
  if(button.disabled)return;
  button.disabled=true;
  $("integrationChecked").textContent="جارٍ فحص الخدمات…";
  try{
    const production="https://espoza-fashion.pages.dev";
    const [db,cloud,elara,push,summary]=await Promise.all([
      sb.rpc("espoza_integration_status"),
      checkServiceUrl(production+"/robots.txt","HEAD"),
      checkServiceUrl(SUPABASE_URL+"/functions/v1/espoza-assistant","GET"),
      checkServiceUrl(SUPABASE_URL+"/functions/v1/espoza-admin-push","GET"),
      sb.rpc("espoza_notification_summary").then(result=>result,()=>({data:null}))
    ]);
    if(actor!==adminAuthSession?.user?.id)return;
    const data=db.data||{};
    const status=(result,expected)=>result?expected.includes(result.status)?"واجهة الخدمة تستجيب":"HTTP "+result.status:"تعذّر التحقق من هذه الجلسة";
    const date=value=>value?"آخر سجل: "+fmtDate(value):"لا يوجد سجل متاح";
    const dispatch=data.push_last_dispatch;
    const rows=[
      ["Supabase",db.error?"تعذّر الاستعلام":"قاعدة البيانات تستجيب",date(data.orders_at)],
      ["Cloudflare Pages",status(cloud,[200,204]),"فحص robots.txt"],
      ["Elara AI",status(elara,[200,405]),"فحص واجهة الدالة؛ حالة مزوّد الذكاء تعتمد على آخر طلب فعلي"],
      ["Push Notifications",status(push,[200,405]),`${data.push_subscriptions??"—"} اشتراك · ${date(data.push_registered_at)}${dispatch?` · آخر إرسال HTTP ${dispatch.status??"—"}، مقبول: ${dispatch.sent??"—"}`:""}`],
      ...notificationRows(summary.data,adminLanguage),
      ["تخزين صور المنتجات",data.product_storage?"الحاوية متاحة":"تعذّر التحقق من الحاوية",date(data.images_at)]
    ];
    $("integrationCards").innerHTML=rows.map(([name,value,detail])=>
      `<article class="stat-card"><div class="stat-label">${esc(name)}</div><strong>${esc(value)}</strong><div class="stat-note">${esc(detail)}</div></article>`).join("");
    $("integrationChecked").textContent="آخر فحص: "+fmtDate(data.checked_at||new Date().toISOString());
  }catch{
    if(actor===adminAuthSession?.user?.id)$("integrationChecked").textContent="تعذّر إكمال الفحص.";
  }finally{button.disabled=false;}
}

function mountEspozaOperations(){
  $("operationsMetric").addEventListener("change",()=>drawOperationsChart(commerceReportData));
  for(const event of ["click","focusin","pointerover"])$("operationsChart").addEventListener(event,interaction=>{
    const bar=interaction.target.closest("[data-chart-summary]");
    if(bar)$("operationsChartDetail").textContent=bar.dataset.chartSummary;
  });
  $("orderAdjustmentForm").addEventListener("submit",saveOrderAdjustment);
  $("crmSearch").addEventListener("input",renderCustomers);
  $("crmStageFilter").addEventListener("change",renderCustomers);
  $("refreshIntegrationHealth").addEventListener("click",loadIntegrations);
  const form=$("seasonForm");
  form.elements.template.addEventListener("change",event=>renderSeasonEditor(event.target.value));
  $("seasonChoices").addEventListener("click",event=>{
    const active=event.target.closest("[data-season]")?.dataset.season;
    if(active)changeSeason($("seasonStatus"),()=>({p_template:active,p_settings:null,p_activate:true}));
  });
  form.addEventListener("submit",event=>{
    event.preventDefault();
    const values=new FormData(form);
    changeSeason($("seasonEditStatus"),async()=>{
      const file=values.get("backgroundFile");
      const background=file?.size?await uploadProductImage(file):values.get("background").trim();
      const template={
        color:values.get("color"),background,
        ornaments:values.has("ornaments"),motion:values.has("motion"),
        messages:Object.fromEntries(["ar","en","he"].map(language=>[language,String(values.get(language)||"").trim()]))
      };
      const next=EspozaSeasons.normalize({...adminSeasonSettings,
        templates:{...adminSeasonSettings.templates,[values.get("template")]:template}});
      if(background&&!next.templates[values.get("template")].background)throw new Error("أدخلي رابط HTTPS صالحًا للصورة.");
      form.elements.background.value=next.templates[values.get("template")].background;
      return {p_template:values.get("template"),p_settings:next.templates[values.get("template")],p_activate:false};
    });
  });
}

function clearOperationsPrivateData(){
  crmProfiles=new Map();
  crmAvailable=false;
  for(const id of ["customersBody","adminOrderTimeline","orderAdjustmentHistory","operationsChartDetail","integrationChecked"])$(id).replaceChildren();
  $("orderOperations").hidden=true;
  adminSeasonSettings=null;
  lockSeasonEditor(true);
}

setInterval(()=>{
  if(typeof currentPage!=="undefined"&&currentPage==="integrations"&&!document.hidden)loadIntegrations();
},60000);

const costFields=["goods","shipping","other"];
function costTotals(data){
  if(!Array.isArray(data.costRows)||!data.days?.length||data.net==null)return null;
  const costs=new Map(data.costRows.map(row=>[row.day,row]));
  let cents=0,missing=0;
  for(const {report_day} of data.days){
    const row=costs.get(report_day);
    if(!row){missing++;continue;}
    for(const key of costFields){
      if(row[key]==null||!Number.isFinite(Number(row[key]))||row[key]<0)return null;
      cents+=Math.round(row[key]*100);
    }
  }
  return {missing,total:cents/100,profit:missing?null:(Math.round(data.net*100)-cents)/100};
}
function renderCostSummary(data){
  const result=costTotals(data);
  $("costForm").hidden=!result;
  $("costForm").style.display=result?"":"none";
  $("costSummary").textContent=result?[
    operationsText("التكاليف المسجلة")+" "+formatOperationsValue("net",result.total),
    operationsText("أيام غير مسجلة")+" "+result.missing,
    operationsText("الربح بعد التكاليف")+" "+formatOperationsValue("net",result.profit)
  ].join(" · "):operationsText("تعذّر تحميل التكاليف");
}
function renderCosts(data,day){
  renderCostSummary(data);
  $("costDay").replaceChildren();
  $("costStatus").textContent="";
  if(!data.costRows)return;
  const saved=new Set(data.costRows.map(row=>row.day));
  for(const {report_day:d} of data.days||[]){
    $("costDay").add(new Option(d+(saved.has(d)?" ✓":""),d));
  }
  if(day)$("costDay").value=day;
  showDayCost();
}
function showDayCost(){
  const row=commerceReportData?.costRows?.find(r=>r.day===$("costDay").value);
  for(const key of costFields)$("cost_"+key).value=row?.[key]??"";
  $("costStatus").textContent="";
}
async function saveDayCost(event){
  event.preventDefault();
  const report=commerceReportData,day=$("costDay").value,button=$("saveCost");
  if(!report?.costRows||!day||button.disabled||!$("costForm").checkValidity())return;
  const values=Object.fromEntries(costFields.map(k=>[k,$("cost_"+k).valueAsNumber]));
  const old=report.costRows.find(r=>r.day===day);
  const controls=Array.from($("costForm").elements);
  controls.forEach(el=>el.disabled=true);
  try{
    await requireAdminSession();
    if(report!==commerceReportData)return;
    const table=sb.from("admin_daily_costs");
    const query=old?table.update(values).match(old):table.insert({day,...values});
    const {data,error}=await query.select("day,goods,shipping,other").single();
    if(report!==commerceReportData)return;
    if(error||!data)throw error;
    if(old)Object.assign(old,data);else report.costRows.push(data);
    renderCosts(report,day);
    $("costStatus").textContent="تم حفظ التكاليف";
  }catch{
    if(report===commerceReportData)$("costStatus").textContent="تعذّر تحميل التقرير. جرّبي مرة أخرى.";
  }finally{controls.forEach(el=>el.disabled=false);}
}

let stockWatchTimer=null,stockWatchRun=0;
function stopStockWatch(){
  ++stockWatchRun;
  clearInterval(stockWatchTimer);
  stockWatchTimer=null;
  $("stockWatch").textContent="تفعيل تنبيه الجهاز";
  $("watchStatus").textContent="";
}
function stockChanges(previous,rows){
  const current=new Map();
  let changed=false;
  for(const [id,size,color,qty] of rows){
    const key=JSON.stringify([id,size,color]);
    current.set(key,qty);
    if(previous&&(!previous.has(key)||previous.get(key)>qty))changed=true;
  }
  return {current,changed};
}
async function toggleStockWatch(){
  if(stockWatchTimer!==null){stopStockWatch();return;}
  const run=++stockWatchRun,actor=adminAuthSession?.user?.id;
  if(!actor)return;
  const valid=()=>run===stockWatchRun&&actor===adminAuthSession?.user?.id;
  const failed=()=>{
    if(!valid())return;
    stopStockWatch();
    $("watchStatus").textContent="تعذّر تشغيل التنبيه. تحققي من الاتصال والأذونات.";
  };
  $("stockWatch").disabled=true;
  try{
    if(await Notification.requestPermission()!=="granted")return failed();
    const registration=await getAdminPushRegistration();
    let previous=null,busy=false;
    async function poll(){
      if(!valid()||busy)return;
      busy=true;
      try{
        const {data,error}=await sb.rpc("espoza_stock_watch");
        if(!valid())return;
        if(error||!Array.isArray(data))return failed();
        const {current,changed}=stockChanges(previous,data);
        previous=current;
        if(changed){
          await registration.showNotification(operationsText("انخفاض المخزون"),{
            body:operationsText("راجعي تنبيهات المخزون في لوحة الإدارة."),tag:"espoza-low-stock",data:{page:"dashboard"}
          });
          if(valid()&&currentPage==="dashboard")loadAdminStockAndUsage();
        }
      }catch{failed();}finally{busy=false;}
    }
    await poll();
    if(!valid())return;
    stockWatchTimer=setInterval(poll,120000);
    $("watchStatus").textContent="";
    $("stockWatch").textContent="إيقاف تنبيه الجهاز";
  }catch{failed();}finally{$("stockWatch").disabled=false;}
}

// Planning only. Keep sample orders separate from the private settings row.
const loyaltyFields=[
 ["spend",.01,"قيمة المشتريات لكل نقطة (₪)","Spend per point (₪)","סכום קנייה לנקודה (₪)"],
 ["threshold",1,"عدد النقاط لكل مكافأة","Points per reward","נקודות להטבה"],
 ["reward",.01,"قيمة المكافأة (₪)","Reward value (₪)","שווי ההטבה (₪)"],
 ["referral",1,"نقاط للمُحيلة بعد أول طلب مكتمل لصديقتها","Referrer points after a friend’s first completed order","נקודות למפנה אחרי ההזמנה הראשונה שהושלמה"],
 ["gift",.01,"الحد الأعلى لبطاقة الهدية (₪)","Gift card limit (₪)","סכום מרבי לכרטיס מתנה (₪)"]
];
function loyaltyPlan(raw){
 const plan={};
 for(const [key,step] of loyaltyFields){
  const value=raw[key];
  if(value==null||value==="")continue;
  if(!/^\d+(\.\d{1,2})?$/.test(String(value))||+value>1000000||+value<step||
     (step===1&&!Number.isInteger(+value)))return null;
  plan[key]=+value;
 }
 if(!plan.spend||!!plan.threshold!==!!plan.reward)return null;
 return plan;
}
function loyaltyExample(plan,total,discount){
 const cents=n=>Math.round(n*100);
 if(!plan||!Number.isFinite(total)||!Number.isFinite(discount)||total<0||total>1000000||discount<0||discount>total)return null;
 const points=Math.floor((cents(total)-cents(discount))/cents(plan.spend));
 const rewards=plan.threshold?Math.floor(points/plan.threshold):0;
 return {points,value:rewards*cents(plan.reward||0)/100};
}
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",()=>{
 const page=$("page-coupons");
 if(!page)return;
 const form=document.createElement("form");
 form.id="loyaltyPanel";
 form.className="panel";
 form.translate=false;
 form.style.cssText="margin-top:18px;padding:18px";
 page.append(form);
 const tr=(ar,en,he)=>adminLanguage==="en"?en:adminLanguage==="he"?he:ar;
 const samples=[
  ["total",.01,"قيمة المنتجات قبل الخصم (₪)","Products before discount (₪)","מוצרים לפני הנחה (₪)"],
  ["discount",.01,"الخصم (₪)","Discount (₪)","הנחה (₪)"]
 ];
 const fields=rows=>rows.map(([key,step,...label])=>`<label class="field">${tr(...label)}
  <input class="text-input" name="${key}" type="number" min="${rows===samples?0:step}" max="1000000" step="${step}" ${key==="spend"?"required":""}></label>`).join("");
 const read=()=>Object.fromEntries(new FormData(form));
 function preview(){
  const raw=read(),plan=loyaltyPlan(raw);
  const result=loyaltyExample(plan,+raw.total,+raw.discount);
  const out=form.querySelector("output");
  form.querySelector('[role="status"]').textContent="";
  if(!plan)out.textContent=tr("حدّد قيمة النقطة. عند اختيار مكافأة أدخل عدد النقاط وقيمتها معًا.","Enter spend per point. For rewards, enter both points and value.","יש להזין סכום לנקודה. להטבה יש להזין גם נקודות וגם שווי.");
  else if(!result)out.textContent=tr("تحقّق من قيمة المنتجات والخصم.","Check subtotal and discount.","יש לבדוק את סכום המוצרים וההנחה.");
  else out.textContent=tr("النقاط","Points","נקודות")+" "+result.points+
    (plan.threshold?" · "+tr("قيمة المكافآت","Rewards","שווי הטבות")+" ₪"+result.value.toFixed(2):"")+
    (plan.referral?" · "+tr("نقاط المُحيلة","Referral points","נקודות למפנה")+" "+plan.referral:"");
 }
 let loaded=false,revision=0;
 function render(values){
  form.innerHTML=`<h3 class="panel-title">${tr("برنامج الولاء · مسودة خاصة","Loyalty · Private draft","מועדון לקוחות · טיוטה פרטית")}</h3>
   <p>${tr("المكافآت متوقفة. الحفظ لا يمنح نقاطًا ولا يصدر بطاقات هدايا.","Rewards are off. Saving issues no points or gift cards.","ההטבות כבויות. שמירה אינה מעניקה נקודות או כרטיסי מתנה.")}</p>
   <div class="settings-grid">${fields(loyaltyFields)}</div>
   <h4>${tr("تجربة طلب مكتمل","Simulate a completed order","הדמיית הזמנה שהושלמה")}</h4>
   <p class="hint">${tr("نحسب النقاط الكاملة بعد الخصم دون التوصيل. أرقام التجربة لا تُحفظ.","Whole points after discounts, excluding delivery. Sample amounts are never saved.","נקודות שלמות לאחר הנחה וללא משלוח. סכומי הדוגמה אינם נשמרים.")}</p>
   <div class="settings-grid">${fields(samples)}</div>
   <output style="display:block;margin:16px 0;font-weight:bold"></output>
   <button class="btn primary" type="submit">${tr("حفظ المسودة","Save draft","שמירת טיוטה")}</button> <span role="status"></span>`;
  for(const [key] of [...loyaltyFields,...samples])form.elements.namedItem(key).value=values[key]??"";
  preview();
 }
 form.oninput=preview;
 form.onsubmit=async event=>{
  event.preventDefault();
  const value=loyaltyPlan(read()),button=form.querySelector("button"),status=form.querySelector('[role="status"]');
  if(!loaded||!value||button.disabled)return;
  button.disabled=true;
  const snapshot=JSON.stringify(value);
  try{
   await requireAdminSession();
   const {error}=await sb.from("store_settings").upsert({key:"loyalty_draft",value},{onConflict:"key"});
   if(error)throw error;
   if(snapshot===JSON.stringify(loyaltyPlan(read())))status.textContent=tr("حُفظت دون تفعيل","Saved without activation","נשמר ללא הפעלה");
  }catch(error){status.textContent=friendlyError(error);}
  finally{button.disabled=false;}
 };
 async function open(){
  const id=++revision;
  if(page.classList.contains("hidden")){loaded=false;form.replaceChildren();return;}
  form.textContent="…";
  try{
   await requireAdminSession();
   const {data,error}=await sb.from("store_settings").select("value").eq("key","loyalty_draft").maybeSingle();
   if(id!==revision)return;
   if(error)throw error;
   render({...data?.value,total:200,discount:0});
   loaded=true;
  }catch(error){if(id===revision)form.textContent=friendlyError(error);}
 }
 new MutationObserver(open).observe(page,{attributes:true,attributeFilter:["class"]});
 new MutationObserver(()=>{if(loaded)render(read());}).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
});

// product_sizes already includes the sum across colors. Never add variant units twice.
function sizeInventoryRows(items,query="",size=""){
 const term=query.trim().toLowerCase();
 return items.filter(p=>!p.archived_at&&[p.name,p.name_en,p.name_he,p.sku].some(v=>String(v||"").toLowerCase().includes(term)))
 .map(p=>{
  const counts=new Map((p.product_sizes||[]).map(row=>[String(row.size),row.stock==null?null:Number(row.stock)]));
  const units=[...counts.values()];
  const total=units.length&&units.every(Number.isFinite)?units.reduce((a,b)=>a+b,0):p.stock??null;
  return {product:p,counts,total};
 }).filter(row=>!size||row.counts.has(size));
}
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",()=>{
 const page=$("page-products");
 if(!page)return;
 const box=document.createElement("details");
 box.id="sizeInventory";
 box.className="panel";
 box.translate=false;
 box.innerHTML=`<summary class="panel-title" style="cursor:pointer;color:var(--wine)"></summary>
 <div style="display:flex;flex-wrap:wrap;gap:8px;margin:14px 0">
 <input type="search" class="text-input" style="flex:2 1 170px;min-width:0">
 <select class="text-input" style="flex:1 1 115px"></select><button type="button" class="btn"></button></div>
 <p role="status" class="hint"></p><div class="table-wrap" tabindex="0" style="max-height:52vh"></div>`;
 page.prepend(box);
 const find=s=>box.querySelector(s),search=find("input"),select=find("select"),refresh=find("button"),status=find("p"),wrap=find(".table-wrap");
 const tr=(ar,en,he)=>adminLanguage==="en"?en:adminLanguage==="he"?he:ar;
 let items=null,columns=[],revision=0;
 function labels(){
  find("summary").textContent=tr("المخزون حسب المنتج والمقاس","Stock by product and size","מלאי לפי מוצר ומידה");
  search.placeholder=tr("اسم المنتج أو رمزه","Product name or SKU","שם מוצר או מק״ט");
  search.setAttribute("aria-label",search.placeholder);
  select.setAttribute("aria-label",tr("المقاس","Size","מידה"));
  refresh.textContent=tr("تحديث المخزون","Refresh stock","רענון מלאי");
  const previous=select.value;
  select.replaceChildren(new Option(tr("كل المقاسات","All sizes","כל המידות"),""),...columns.map(s=>new Option(s,s)));
  if(columns.includes(previous))select.value=previous;
  draw();
 }
 function draw(){
  if(!items)return;
  const rows=sizeInventoryRows(items,search.value,select.value);
  const sizes=select.value?[select.value]:columns;
  const table=document.createElement("table");
  table.style.cssText="width:100%;border-collapse:separate;border-spacing:0";
  table.setAttribute("aria-label",find("summary").textContent);
  function cell(row,value,header=false){
   const first=!row.cells.length;
   const el=document.createElement(header||first?"th":"td");
   el.textContent=value??"?";
   if(header||first)el.scope=header?"col":"row";
   el.style.cssText="text-align:center;padding:9px;white-space:nowrap;background:white";
   if(first||header)el.style.position="sticky";
   if(first){el.style.insetInlineStart="0";el.style.zIndex=header?3:1;el.style.textAlign="start";el.style.whiteSpace="normal";el.style.minWidth="95px";}
   if(header){el.style.top="0";el.style.background="var(--cream)";if(!first)el.style.zIndex=2;}
   if(value===0)el.style.color="#af2639";
   row.append(el);
  }
  const head=table.createTHead().insertRow(),body=table.createTBody();
  cell(head,tr("المنتج","Product","מוצר"),true);
  cell(head,tr("المجموع","Total","סה״כ"),true);
  for(const size of sizes)cell(head,size,true);
  for(const {product:p,counts,total} of rows){
   const row=body.insertRow();
   cell(row,p["name_"+adminLanguage]||p.name);
   cell(row,total);
   row.lastChild.style.fontWeight="bold";
   for(const size of sizes)cell(row,counts.has(size)?counts.get(size):"—");
  }
  status.textContent=rows.length?tr("المجموع لكل المقاسات · ٠ نفد · — غير مدرج · ؟ غير محدد","Total across sizes · 0 sold out · — not listed · ? unknown","סה״כ לכל המידות · 0 אזל · — לא קיים · ? לא ידוע"):tr("لا توجد نتائج","No results","אין תוצאות");
  wrap.replaceChildren(table);
 }
 async function reload(){
  const id=++revision;
  items=null;wrap.replaceChildren();refresh.disabled=true;
  status.textContent=tr("جارٍ تحميل الكميات…","Loading stock…","טוען מלאי…");
  try{
   await requireAdminSession();
   const {data,error}=await sb.from("products").select("name,name_en,name_he,sku,stock,archived_at,product_sizes(size,stock)").is("archived_at",null).order("name");
   if(id!==revision)return;
   if(error)throw error;
   items=data||[];
   columns=[...new Set(items.flatMap(p=>(p.product_sizes||[]).map(r=>String(r.size))))].sort((a,b)=>a.localeCompare(b,"en",{numeric:true}));
   labels();
  }catch(error){if(id===revision)status.textContent=friendlyError(error);}
  finally{if(id===revision)refresh.disabled=false;}
 }
 function reset(){
  ++revision;items=null;columns=[];search.value="";wrap.replaceChildren();status.textContent="";refresh.disabled=false;labels();
 }
 search.oninput=select.onchange=draw;
 refresh.onclick=reload;
 box.ontoggle=()=>box.open?reload():reset();
 new MutationObserver(()=>{if(page.classList.contains("hidden"))box.open=false;}).observe(page,{attributes:true,attributeFilter:["class"]});
 new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
 labels();
});

function animateFinancialCards(data) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const entries = Array.from($("operationsCards").querySelectorAll(".stat-value"), (element, index) => {
    const key = financialLabels[index][0];
    const options = financialAmounts.has(key)
      ? {style:"currency", currency:"ILS"}
      : {maximumFractionDigits:0};
    return {element, value:Number(data[key]), final:element.textContent, format:new Intl.NumberFormat(adminLanguage, options)};
  }).filter(entry => Number.isFinite(entry.value) && entry.value !== 0);
  if (!entries.length) return;
  const start = performance.now();
  function tick(now) {
    if (!entries[0].element.isConnected) return;
    const progress = Math.max(0, Math.min(1, (now - start) / 760));
    const fraction = 1 - (1 - progress) ** 3;
    for (const entry of entries) {
      entry.element.textContent = progress === 1 ? entry.final : entry.format.format(entry.value * fraction);
    }
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function mountWorldClock() {
  const cities = [
    ["Asia/Hebron", 59.75, 36.58, "فلسطين", "Palestine", "פלסטין"],
    ["America/New_York", 29.44, 30.54, "نيويورك", "New York", "ניו יורק"],
    ["Europe/Paris", 50.65, 24.92, "باريس", "Paris", "פריז"],
    ["Asia/Dubai", 65.35, 41.22, "دبي", "Dubai", "דובאי"],
    ["Asia/Tokyo", 88.81, 34, "طوكيو", "Tokyo", "טוקיו"]
  ];
  const panel = document.createElement("section");
  panel.className = "market-map";
  panel.translate = false;
  panel.innerHTML = '<div><h3></h3><output></output></div><div class="continents"></div>';
  const map = panel.querySelector(".continents");
  let selected = 0;
  function update() {
    const language = document.documentElement.lang;
    const column = language === "en" ? 4 : language === "he" ? 5 : 3;
    panel.querySelector("h3").textContent = ["توقيت المدن حول العالم", "World clock", "שעון עולמי"][column - 3];
    const city = cities[selected];
    const time = new Intl.DateTimeFormat(language, {
      timeZone:city[0], hour:"2-digit", minute:"2-digit", weekday:"long"
    }).format(new Date());
    panel.querySelector("output").textContent = city[column] + " · " + time;
    Array.from(map.children).forEach((pin, index) => {
      pin.title = cities[index][column];
      pin.setAttribute("aria-label", pin.title);
      pin.setAttribute("aria-pressed", String(index === selected));
    });
  }
  cities.forEach(([, x, y], index) => {
    const pin = document.createElement("button");
    pin.type = "button";
    pin.style.setProperty("--x", x + "%");
    pin.style.setProperty("--y", y + "%");
    pin.addEventListener("click", () => {
      selected = index;
      update();
    });
    map.append(pin);
  });
  $("operationsCards").after(panel);
  update();
  new MutationObserver(update).observe(document.documentElement, {attributes:true, attributeFilter:["lang"]});
  setInterval(update, 30000);
}
if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", mountWorldClock);
