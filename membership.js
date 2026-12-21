(()=>{
 const el=id=>document.getElementById(id);
 const tr=(ar,en,he)=>({ar,en,he}[lang]||ar);
 const fail=()=>toast(tr("تعذّر إكمال العملية","Could not complete this action","הפעולה נכשלה"));
 const view=el("customerAccountLoggedIn"), nav=el("memberNav");
 const avatar=el("portrait");
 let member,photoVersion=0;
 function displayPhoto(url){
  photoText(!!url);
  avatar.innerHTML=storeIcon("user");
  if(url){
   const img=new Image();img.alt="";img.src=url;avatar.replaceChildren(img);
  }
 }
 function toggle(id,button){
  const show=el(id)?.hidden||view.dataset.mode!==button?.dataset.mode;
  for(const key of ["memberEdit","memberOrders","memberHelp"])el(key).hidden=key!==id||!show;
  for(const row of nav.querySelectorAll("button[aria-controls]"))row.setAttribute("aria-expanded",String(show&&row===button));
  view.dataset.mode=show?button?.dataset.mode||"":"";
  if(show&&id){
   button.after(el(id));
   if(id==="memberHelp")reports();
   if(button.getBoundingClientRect().bottom>innerHeight*.56)button.scrollIntoView({block:"start"});
  }
 }
 window.memberSync=p=>{
  if(member!==p.user_id){
   if(editor.open)editor.close();
   discard();
   member=p.user_id;
   el("reportBody").value="";
   el("reportHistory").replaceChildren();
   toggle();
  }

  el("handle").value=p.username||"";
  el("memberName").textContent=p.username?"@"+p.username:p.name;
  displayPhoto(p.portrait);
 };
 window.handleTaken=()=>tr("اسم المستخدم محجوز","Username already taken","שם המשתמש תפוס");
 const editor=el("photoEditor"), picker=el("photoFile"), canvas=el("photoCrop");
 const zoom=el("photoZoom"), status=el("photoStatus");
 const context=canvas.getContext("2d");
 let source=null,offsetX=0,offsetY=0,drag=null,saving=false;
 function discard(){
  photoVersion++;
  drag=null;
  source=null;
  zoom.value="1";
  offsetX=offsetY=0;
  context.clearRect(0,0,canvas.width,canvas.height);
 }
 function draw(){
  if(!source)return;
  const size=canvas.width;
  const scale=size*Number(zoom.value)/Math.min(source.naturalWidth,source.naturalHeight);
  const width=source.naturalWidth*scale,height=source.naturalHeight*scale;
  const clamp=(n,limit)=>Math.max(-limit,Math.min(limit,n));
  offsetX=clamp(offsetX,(width-size)/2);
  offsetY=clamp(offsetY,(height-size)/2);
  context.fillStyle="#fffaf3";
  context.fillRect(0,0,size,size);
  context.drawImage(source,(size-width)/2+offsetX,(size-height)/2+offsetY,width,height);
 }
 function controls(){
  const editing=!!source;
  el("photoSave").hidden=!editing;
  el("photoTools").hidden=!editing;
  el("removePhoto").hidden=editing||!customerProfile?.portrait;
  el("photoStage").hidden=!editing&&!customerProfile?.portrait;
  canvas.hidden=!editing;
  el("photoStage").querySelector("img")?.remove();
  if(!editing&&customerProfile?.portrait){
   const img=new Image();
   img.alt="";img.src=customerProfile.portrait;el("photoStage").append(img);
  }
  for(const b of editor.querySelectorAll("button,input"))b.disabled=saving;
  el("customerProfileSave").disabled=saving;
 }
 function openPhoto(){
  if(!customerProfile||saving)return;
  discard();status.textContent="";
  controls();
  if(customerProfile.portrait)editor.showModal();
  else picker.click();
 }
 el("editPortrait").onclick=openPhoto;
 el("photoLabel").onclick=openPhoto;
 el("photoChoose").onclick=()=>picker.click();
 el("photoCancel").onclick=()=>editor.close();
 editor.oncancel=e=>{if(saving)e.preventDefault()};
 editor.onclose=()=>{discard();el("photoStage").querySelector("img")?.remove()};
 zoom.oninput=draw;
 canvas.onpointerdown=e=>{
  if(!source||!e.isPrimary)return;
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY};
 };
 canvas.onlostpointercapture=()=>{drag=null};
 canvas.onpointermove=e=>{
  if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
  const ratio=canvas.width/canvas.clientWidth;
  offsetX+=(e.clientX-drag.x)*ratio;
  offsetY+=(e.clientY-drag.y)*ratio;
  drag={x:e.clientX,y:e.clientY};
  draw();
 };
 canvas.onkeydown=e=>{
  const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];
  if(!delta)return;
  e.preventDefault();offsetX+=delta[0];offsetY+=delta[1];draw();
 };
 picker.onchange=async()=>{
  const file=picker.files[0];picker.value="";
  if(!file||!customerProfile||saving)return;
  discard();
  const version=photoVersion;
  controls();
  status.textContent=tr("جارٍ تجهيز الصورة…","Preparing photo…","מכין את התמונה…");
  if(!editor.open)editor.showModal();
  try{
   if(file.size>8*1024*1024){
    status.textContent=tr("اختاري صورة أصغر من ٨ ميجابايت","Choose a photo under 8 MB","בחרי תמונה קטנה מ־8 MB");
    return;
   }
   if(!file.type.startsWith("image/")||file.type==="image/svg+xml")throw Error();
   const img=new Image(),url=URL.createObjectURL(file);
   try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
   if(version!==photoVersion||!editor.open)return;
   source=img;status.textContent="";
   canvas.tabIndex=0;
   controls();draw();
  }catch{
   if(version===photoVersion)status.textContent=tr("تعذّر فتح الصورة. جرّبي صورة أخرى.","Could not open this photo. Try another.","לא ניתן לפתוח את התמונה. נסי תמונה אחרת.");
  }
 };
 async function savePhoto(value){
  if(saving||!customerProfile||member!==customerProfile.user_id)return;
  const id=customerProfile.id;
  saving=true;controls();
  status.textContent=tr("جارٍ الحفظ…","Saving…","שומר…");
  try{
   const {data,error}=await getCustomerSupabase().from("customers").update({portrait:value,updated_at:new Date().toISOString()}).eq("id",id).select("portrait").single();
   if(customerProfile?.id!==id)return;
   if(error||!data)throw Error();
   customerProfile.portrait=data.portrait;
   displayPhoto(data.portrait);
   editor.close();
   toast(tr("تم تحديث صورة الحساب","Profile photo updated","תמונת הפרופיל עודכנה"));
  }catch{
   status.textContent=tr("تعذّر الحفظ. حاولي مجددًا.","Could not save. Please try again.","השמירה נכשלה. נסי שוב.");
  }finally{saving=false;controls()}
 }
 el("removePhoto").onclick=()=>{
  if(confirm(tr("إزالة صورة الحساب؟","Remove your profile photo?","להסיר את תמונת הפרופיל?")))savePhoto(null);
 };
 el("photoSave").onclick=()=>{
  if(!source)return;
  const output=document.createElement("canvas");
  output.width=output.height=192;
  output.getContext("2d").drawImage(canvas,0,0,192,192);
  savePhoto(output.toDataURL("image/jpeg",.82));
 };
 function photoText(hasPhoto){
  const text=hasPhoto?tr("تغيير صورة الحساب","Change profile photo","שינוי תמונת הפרופיל"):tr("إضافة صورة للحساب","Add profile photo","הוספת תמונת פרופיל");
  el("photoLabel").textContent=text;
  el("editPortrait").setAttribute("aria-label",text);
 }
 window.memberLabels=()=>{
  const mode=view.dataset.mode;
  for(const id of ["memberEdit","memberOrders","memberHelp"])nav.before(el(id));
  nav.replaceChildren();
  function row(icon,label,key,action){
   const b=document.createElement("button");
   b.type="button";b.dataset.mode=key;b.innerHTML=storeIcon(icon);
   if(key){
    b.setAttribute("aria-controls",key==="help"?"memberHelp":key==="edit"?"memberEdit":"memberOrders");
    b.setAttribute("aria-expanded","false");
   }
   b.append(label);b.onclick=()=>action(b);nav.append(b);
   if(key===mode&&mode){view.dataset.mode="";action(b)}
  }
  row("heart",tr("المفضلة","Wishlist","מועדפים"),"",()=>{goStoreHome({scroll:false});scrollToWishlist()});
  row("bag",tr("طلباتي","My orders","ההזמנות שלי"),"orders",b=>toggle("memberOrders",b));
  row("truck",tr("تتبّع الطلبات","Track orders","מעקב הזמנות"),"track",b=>toggle("memberOrders",b));
  row("bill",tr("الفواتير","Invoices","חשבוניות"),"bills",b=>toggle("memberOrders",b));
  row("user",tr("الملف الشخصي والعنوان","Profile & address","פרופיל וכתובת"),"edit",b=>toggle("memberEdit",b));
  if(window.espozaApp?.canManageNotifications?.())row("bell",tr("الإشعارات","Notifications","התראות"),"",()=>window.espozaApp.openNotificationSettings());
  row("support",tr("البلاغات","Reports","דיווחים"),"help",b=>toggle("memberHelp",b));
  photoText(!!customerProfile?.portrait);
  el("photoTitle").textContent=tr("صورة الحساب","Profile photo","תמונת פרופיל");
  el("photoHint").textContent=tr("حرّكي الصورة واضبطي التكبير","Drag to reposition and adjust zoom","גררי את התמונה והתאימי את ההגדלה");
  canvas.setAttribute("aria-label",el("photoHint").textContent);
  el("photoChoose").textContent=tr("اختيار صورة جديدة","Choose a new photo","בחירת תמונה חדשה");
  el("photoSave").textContent=tr("حفظ الصورة","Save photo","שמירת התמונה");
  el("photoCancel").textContent=tr("إلغاء","Cancel","ביטול");
  el("removePhoto").textContent=tr("إزالة الصورة","Remove photo","הסרת תמונה");
  el("handle").placeholder=tr("مثلاً sarah_01","e.g. sarah_01","לדוגמה sarah_01");
  el("handleLabel").textContent=tr("اسم المستخدم","Username","שם משתמש");
  el("handleHint").textContent=tr("من ٣ إلى ٣٠ خانة باستخدام أحرف إنجليزية، أرقام، نقطة أو شرطة سفلية","3–30 characters using English letters, numbers, dots or underscores","3–30 תווים של אותיות באנגלית, ספרות, נקודה או קו תחתון");
  el("reportLabel").textContent=tr("احكي لنا شو صار، بدون كلمات مرور أو بيانات دفع","Describe the issue without passwords or payment details","תארי את הבעיה ללא סיסמאות או פרטי תשלום");
  el("reportSend").textContent=tr("إرسال للإدارة","Send to management","שליחה להנהלה");
  el("deleteMember").textContent=tr("حذف الحساب","Delete account","מחיקת החשבון");
 };
 async function reports(){
  const id=member,box=el("reportHistory");
  const {data,error}=await getCustomerSupabase().from("member_reports").select("body,resolved").eq("member",id).order("created_at",{ascending:false});
  if(id!==member)return;
  if(error)return fail();
  box.replaceChildren(...data.map(item=>{
   const p=document.createElement("p");
   p.textContent=(item.resolved?tr("تم الحل","Resolved","טופל"):tr("قيد المراجعة","Under review","בבדיקה"))+" · "+item.body;
   return p;
  }));
 }
 el("reportSend").onclick=async e=>{
  const button=e.currentTarget,body=el("reportBody").value.trim();
  if(!body)return el("reportBody").focus();
  button.disabled=true;
  try{
   const {error}=await getCustomerSupabase().from("member_reports").insert({body});
   if(error)return fail();
   el("reportBody").value="";
   await reports();
  }finally{button.disabled=false}
 };
 el("customerOrders").addEventListener("click",async e=>{
  const b=e.target.closest("[data-track-member]");
  if(!b)return;
  b.disabled=true;
  const {data,error}=await getCustomerSupabase().rpc("espoza_customer_order_receipt",{p_order_id:b.dataset.trackMember});
  b.disabled=false;
  if(!b.isConnected)return;
  if(error||!data?.tracking_code)return toast(tr("رمز التتبع غير متوفر","No tracking code yet","אין עדיין קוד מעקב"));
  const code=data.tracking_code;
  const copy=document.createElement("button");
  copy.className="chip clickable member-copy";
  copy.textContent=tr("نسخ","Copy","העתקה");
  copy.onclick=()=>navigator.clipboard.writeText(code).then(()=>copy.textContent=tr("تم النسخ","Copied","הועתק"),fail);
  b.removeAttribute("data-track-member");b.classList.add("member-code");
  b.textContent=code;b.dir="ltr";b.onclick=()=>openOrderTracking(code);b.after(copy);
 });
 el("deleteMember").onclick=async e=>{
  const expected=customerProfile?.user_id;
  if(!expected||!confirm(tr("حذف الحساب والمفضلة والمحادثات والبلاغات نهائيًا؟ تبقى سجلات الطلبات والفواتير. يلزم تسجيل دخول خلال آخر 10 دقائق.","Permanently delete your account, favorites, chats and reports? Orders and invoices are retained. Sign-in within the last 10 minutes is required.","למחוק לצמיתות את החשבון, המועדפים, השיחות והדיווחים? הזמנות וחשבוניות יישמרו. נדרשת כניסה בעשר הדקות האחרונות.")))return;
  if(prompt(tr("اكتبي DELETE للتأكيد","Type DELETE to confirm","הקלידי DELETE לאישור"))!=="DELETE")return;
  const b=e.currentTarget;b.disabled=true;
  const db=getCustomerSupabase();
  const {data,error}=await db.rpc("close_membership",{expected});
  b.disabled=false;
  if(error)return fail();
  if(data==="login")return alert(tr("سجّلي الخروج ثم ادخلي مجددًا لتأكيد هويتك","Sign out and back in to verify your identity","התנתקי והתחברי מחדש לאימות הזהות"));
  if(data==="pending")return alert(tr("أكملي الطلبات المفتوحة أولًا","Finish open orders first","יש להשלים הזמנות פתוחות תחילה"));
  if(data==="deleted"){
   await db.auth.signOut({scope:"local"});
   try{localStorage.removeItem(cartStorageKey(expected));localStorage.removeItem("espoza_recent_v2_"+expected)}catch{}
   location.replace("./");
  }
 };
 window.memberLabels();
 if(customerProfile)window.memberSync(customerProfile);
})();
