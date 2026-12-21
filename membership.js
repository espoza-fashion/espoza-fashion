(()=>{
 const el=id=>document.getElementById(id);
 const tr=(ar,en,he)=>({ar,en,he}[lang]||ar);
 const fail=()=>toast(tr("تعذّر إكمال العملية","Could not complete this action","הפעולה נכשלה"));
 const view=el("customerAccountLoggedIn"), nav=el("memberNav");
 const avatar=el("portrait");
 let member,photoVersion=0;
 function displayPhoto(url){
  avatar.dataset.photo=url||"";
  avatar.innerHTML=storeIcon("user");
  if(url){
   const img=new Image();img.alt="";img.src=url;avatar.replaceChildren(img);
  }
 }
 function toggle(id,button){
  const show=el(id)?.hidden||view.dataset.mode!==button?.dataset.mode;
  for(const key of ["memberEdit","memberOrders","memberHelp"])el(key).hidden=key!==id||!show;
  for(const row of nav.children)row.setAttribute("aria-expanded",String(show&&row===button));
  view.dataset.mode=show?button?.dataset.mode||"":"";
  if(show&&id){
   button.after(el(id));
   if(id==="memberHelp")reports();
   button.scrollIntoView({block:"nearest"});
  }
 }
 window.memberSync=p=>{
  if(member!==p.user_id){
   member=p.user_id;
   el("reportBody").value="";
   el("reportHistory").replaceChildren();
   toggle();
  }
  photoVersion++;
  el("customerProfileSave").disabled=false;
  el("handle").value=p.username||"";
  el("memberName").textContent=p.username?"@"+p.username:p.name;
  displayPhoto(p.portrait);
 };
 window.handleTaken=()=>tr("اسم المستخدم محجوز","Username already taken","שם המשתמש תפוס");
 el("removePhoto").onclick=()=>{photoVersion++;displayPhoto();el("customerProfileSave").disabled=false};
 el("photoFile").onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value="";
  const version=++photoVersion;
  el("customerProfileSave").disabled=true;
  try{
   if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>8388608)throw Error();
   const source=await createImageBitmap(file);
   const side=Math.min(source.width,source.height);
   const canvas=document.createElement("canvas");canvas.width=canvas.height=192;
   canvas.getContext("2d").drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,0,0,192,192);
   source.close();
   if(version===photoVersion)displayPhoto(canvas.toDataURL("image/jpeg",.8));
  }catch{fail()}finally{if(version===photoVersion)el("customerProfileSave").disabled=false}
 };
 window.memberLabels=()=>{
  const mode=view.dataset.mode;
  for(const id of ["memberEdit","memberOrders","memberHelp"])nav.before(el(id));
  nav.replaceChildren();
  function row(icon,label,key,action){
   const b=document.createElement("button");
   b.type="button";b.dataset.mode=key;b.innerHTML=storeIcon(icon);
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
  el("photoLabel").textContent=tr("صورة الحساب","Profile photo","תמונת פרופיל")+" · JPG, PNG, WebP · 8 MB";
  el("removePhoto").textContent=tr("إزالة الصورة","Remove photo","הסרת תמונה");
  el("handleLabel").textContent=tr("اسم المستخدم","Username","שם משתמש")+" · A–Z 0–9 _ . (3–30)";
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
