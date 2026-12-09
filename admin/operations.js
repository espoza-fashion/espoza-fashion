"use strict";

const financialLabels=[
  ["sales","إجمالي المبيعات","المبلغ المستحق بعد الخصومات وقبل الاسترداد"],
  ["net","صافي الربح حسب المبيعات","المبيعات ناقص الاستردادات المسجّلة"],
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
async function loadIntegrations(){
  if(!adminAuthSession)return;
  const actor=adminAuthSession.user.id;
  const button=$("refreshIntegrationHealth");
  if(button.disabled)return;
  button.disabled=true;
  $("integrationChecked").textContent="جارٍ فحص الخدمات…";
  try{
    const production="https://espoza-fashion.pages.dev";
    const [db,cloud,elara,push]=await Promise.all([
      sb.rpc("espoza_integration_status"),
      checkServiceUrl(production+"/robots.txt","HEAD"),
      checkServiceUrl(SUPABASE_URL+"/functions/v1/espoza-assistant","GET"),
      checkServiceUrl(SUPABASE_URL+"/functions/v1/espoza-admin-push","GET")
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
