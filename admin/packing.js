const Packing=(()=>{
 let stream=null,scanId=0,version=0,picked=[];
 const option=(value,label)=>new Option(label,value);
 const code=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
 function parse(raw,origin){
  raw=raw.trim();
  if(code.test(raw))return raw;
  try{
   const link=new URL(raw);
   const id=new URLSearchParams(link.hash.slice(1)).get("unit");
   if(link.origin===origin&&link.pathname==="/admin/"&&code.test(id))return id;
  }catch{}
  return null;
 }
 function matches(item,unit){
  return item.product_id===unit.product_id&&(item.size||"")===unit.size&&(item.color||"")===unit.color;
 }
 function remaining(items,picked,unit){
  return items.filter(i=>matches(i,unit)).reduce((n,i)=>n+Number(i.qty),0)-picked.filter(i=>matches(i,unit)).length;
 }
 function stop(){
  scanId++;
  stream?.getTracks().forEach(t=>t.stop());stream=null;
  const v=$("packCamera");if(v){v.srcObject=null;v.hidden=true}
 }
 function clear(){version++;stop();picked=[];$("page-packing").replaceChildren()}
 async function open(start){
  clear();
  const ticket=version;
  const root=$("page-packing");
  root.innerHTML='<div class="panel"><h2>رموز المخزون وتجهيز الطرود</h2><p>اختر المنتج والمقاس واللون لإنشاء بطاقة. يمكن مسحها بالكاميرا أو إدخال الرمز يدوياً.</p>'+
  '<div class="pack-grid"><label>المنتج<select id="packProduct"></select></label><label>المقاس<select id="packSize"></select></label><label>اللون<select id="packColor"></select></label><button class="btn" id="packGenerate">إنشاء بطاقة QR</button></div>'+
  '<hr><label>الطلب المراد تجهيزه<select id="packOrder"></select></label><p id="packProgress"></p>'+
  '<form id="packLookup" class="pack-grid"><label>رمز البطاقة<input id="packCode" dir="ltr" required autocomplete="off"></label><button class="btn primary">تحقق من القطعة</button><button type="button" class="btn" id="packScan">تشغيل الكاميرا</button><button type="button" class="btn" id="packStop">إيقاف الكاميرا</button></form>'+
  '<video muted playsinline id="packCamera" hidden></video><p id="packFeedback" role="status"></p><div id="packLabel"></div>'+
  '<div class="pack-grid"><button class="btn" id="packUndo">تراجع عن آخر قطعة</button><button class="btn primary" id="packVerify">تأكيد مطابقة الطرد</button></div></div>';
  const feedback=$("packFeedback"),select=$("packOrder"),product=$("packProduct");
  const report=text=>feedback.textContent=text;
  const order=()=>orders.find(o=>o.id===select.value);
  const items=()=>Array.isArray(order()?.items)?order().items:[];
  product.replaceChildren(...products.filter(p=>!p.archived_at).map(p=>option(p.id,[p.sku,p.name].filter(Boolean).join(" · "))));
  product.onchange=()=>{
   $("packSize").replaceChildren(...productSizes.filter(s=>s.product_id===product.value).map(s=>option(s.size,s.size)));
   const colors=productColors.filter(c=>c.product_id===product.value);
   $("packColor").replaceChildren(...colors.map(c=>option(c.name,c.name)));
   if(!colors.length)$("packColor").append(option("","—"));
  };
  product.onchange();
  select.replaceChildren(option("","استعلام مخزون فقط"),...orders.filter(o=>["confirmed","preparing","processing"].includes(o.status)).map(o=>option(o.id,o.id.slice(0,8)+" · "+fmtDate(o.created_at))));
  function progress(){
   const entries=items();
   const n=entries.reduce((sum,i)=>sum+Number(i.qty),0);
   $("packProgress").textContent=select.value?picked.length+" / "+n+" • "+entries.map(i=>[i.name,i.size,i.color,"×"+i.qty].filter(Boolean).join(" ")).join(" · "):"";
   $("packVerify").disabled=!n||picked.length!==n;
   $("packUndo").disabled=!picked.length;
  }
  select.onchange=()=>{stop();picked=[];progress();report("")};
  $("packUndo").onclick=()=>{picked.pop();progress();report("")};
  progress();
  let busy=false;
  async function call(action,target,options={}){
   if(busy||ticket!==version||!adminAuthSession)return;
   busy=true;select.disabled=true;$("packUndo").disabled=true;
   try{
    const {data,error}=await sb.rpc("espoza_pack",{action,target,...options});
    if(error||!data)throw Error();
    if(ticket!==version||!adminAuthSession)return;
    if(action==="verify"){report("تمت مطابقة الطرد • "+fmtDate(data.verified)+" • لم تتغير حالة الطلب.");return}
    const p=products.find(p=>p.id===data.product_id);
    if(!p)throw Error();
    const href=location.origin+"/admin/#unit="+data.id;
    const qr=qrcode(0,"M");qr.addData(href);qr.make();
    const title=[p.name,data.size,data.color].filter(Boolean).join(" · ");
    $("packLabel").innerHTML='<img alt="QR" src="'+qr.createDataURL(5)+'"><strong>'+esc(title)+'</strong><code dir="ltr">'+esc(data.id)+'</code><a class="btn" download="Espoza-'+esc(data.id)+'.gif" href="'+qr.createDataURL(9)+'">تنزيل الرمز</a>';
    if(action==="lookup"&&select.value){
     if(!(remaining(items(),picked,data)>0)){report("قطعة غير مطابقة أو كمية زائدة. لم تُضف.");return}
     picked.push(data);report("تمت إضافة القطعة إلى قائمة التحقق.");
    }else report((data.scope==="size"?"رصيد المقاس لجميع الألوان":"رصيد اللون والمقاس")+" • "+(data.stock??"—"));
   }catch{report("تعذّر التحقق. راجع الرمز والاتصال ومحتويات الطلب.")}
   finally{busy=false;select.disabled=false;if(ticket===version)progress()}
  }
  function lookup(raw){
   const id=parse(raw,location.origin);
   if(!id){report("الرمز غير صالح.");return}
   $("packCode").value="";
   call("lookup",id);
  }
  $("packGenerate").onclick=()=>call("label",product.value,{chosen_size:$("packSize").value,chosen_color:$("packColor").value});
  $("packVerify").onclick=()=>{if(confirm("تأكيد مطابقة القطع؟ لن تتغير حالة الطلب."))call("verify",select.value,{codes:picked.map(p=>p.id)})};
  $("packLookup").onsubmit=e=>{e.preventDefault();lookup($("packCode").value)};
  $("packStop").onclick=stop;
  $("packScan").onclick=async()=>{
   stop();const scan=scanId;
   try{
    const detector=new BarcodeDetector({formats:["qr_code"]});
    const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}}});
    if(scan!==scanId){camera.getTracks().forEach(t=>t.stop());return}
    const v=$("packCamera");v.srcObject=stream=camera;v.hidden=false;await v.play();
    const end=Date.now()+45000;
    while(scan===scanId&&Date.now()<end){
     const [result]=await detector.detect(v);
     if(scan!==scanId)return;
     if(result){stop();lookup(result.rawValue);return}
     await new Promise(resolve=>setTimeout(resolve,220));
    }
    if(scan===scanId)stop();
   }catch{if(scan===scanId){stop();report("الكاميرا أو المسح غير متاح. أدخل الرمز يدوياً.")}}
  };
  if(start)lookup(start);
 }
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
 window.addEventListener("pagehide",stop);
 return {open,clear,parse,remaining};
})();
