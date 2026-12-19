// Only thread metadata enters Realtime. Fetch message bodies through the scoped RPC.
const EspozaSupport=(()=>{
 const byId=id=>document.getElementById(id);
 const staff=!!byId("page-inbox");
 const txt=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]||ar;
 const node=(tag,text="")=>{const el=document.createElement(tag);el.textContent=text;return el};
 const button=(label,fn)=>{const b=node("button",label);b.type="button";b.onclick=fn;return b};
 const option=(name,id)=>new Option(name,id);
 let active=null;
 function close(){
  const c=active;
  if(!c)return;
  active=null;
  clearInterval(c.timer);
  if(c.channel)c.api.removeChannel(c.channel).catch(()=>{});
  c.subscription?.unsubscribe();
  c.observer?.disconnect();
  if(staff)c.view.replaceChildren();else c.view.remove();
 }
 function fail(c){
  if(c===active)c.status.textContent=txt("تعذّر الاتصال. تحقق من الشبكة أو تسجيل الدخول ثم أعد المحاولة.","Check your connection and sign-in, then retry.","בדקו את החיבור ואת הכניסה ונסו שוב.");
 }
 async function rpc(c,action,extra={}){
  const result=await c.api.rpc("espoza_support",{action,target:c.target,...extra});
  if(result.error||active!==c)throw Error();
  return result.data;
 }
 function bubble(c,row){
  const el=node("article");
  el.className=row.staff===staff?"support-own":"";
  const message=node("p",row.message);message.dir="auto";
  el.append(message);
  const p=row.product_card;
  if(p){
   const card=node("strong",p.name+" · ₪"+p.price);
   const sizes=node("div",(p.sizes||[]).map(s=>s.size+" × "+(s.stock??"—")).join(" / "));
   el.append(card,sizes);
  }
  const receipt=row.staff===staff&&row.id<=(staff?c.thread.customer_seen:c.thread.team_seen);
  el.append(node("small",new Date(row.created_at).toLocaleString(document.documentElement.lang,{dateStyle:"short",timeStyle:"short"})+(receipt?" · "+txt("قُرئت","Read","נקראה"):"")));
  if(row.staff!==staff){
   el.dataset.incoming=String(row.id);
   c.observer.observe(el);
  }
  return el;
 }
 function paint(c,scroll){
  c.observer.disconnect();
  const before=c.feed.scrollHeight,top=c.feed.scrollTop;
  const bottom=before-top-c.feed.clientHeight<50;
  c.feed.replaceChildren(...c.rows.map(r=>bubble(c,r)));
  c.more.hidden=!c.canPage;
  if(!c.rows.length)c.feed.append(node("p",txt("ابدئي بإرسال رسالة للفريق.","Send a message to start.","שלחי הודעה כדי להתחיל.")));
  c.feed.scrollTop=scroll==="older"?top+c.feed.scrollHeight-before:bottom||scroll==="end"?c.feed.scrollHeight:top;
 }
 async function refresh(c){
  if(c!==active||document.hidden)return;
  if(c.pending){c.again=true;return}
  c.pending=true;
  try{
   let query=c.api.from("support_threads").select("customer,updated_at,last_id,team_seen,customer_seen").order("updated_at",{ascending:false});
   if(!staff)query=query.eq("customer",c.actor);
   const {data,error}=await query;
   if(error||active!==c)throw Error();
   if(staff){
    c.people.replaceChildren(option(txt("اختر محادثة","Select conversation","בחירת שיחה"),""),...data.map(r=>option("#"+r.customer.slice(0,8)+" · "+new Date(r.updated_at).toLocaleString(document.documentElement.lang),r.customer)));
    c.people.value=c.target||"";
   }
   const target=c.target,thread=data.find(r=>r.customer===target);
   if(!target){c.status.textContent=data.length?"":txt("لا توجد محادثات.","No conversations.","אין שיחות.");return}
   if(staff&&!thread){c.feed.replaceChildren();c.form.hidden=true;return}
   if(!c.thread||thread?.last_id!==c.thread.last_id){
    const rows=await rpc(c,"history");
    if(c.target!==target)return;
    const merged=new Map(c.rows.map(r=>[r.id,r]));
    rows.forEach(r=>merged.set(r.id,r));
    c.rows=[...merged.values()].sort((a,b)=>a.id-b.id);
    c.canPage=c.canPage||rows.length===50;
   }
   if(!c.thread||JSON.stringify(thread)!==JSON.stringify(c.thread)){
    c.thread=thread||{last_id:0};paint(c);
   }
   c.form.hidden=false;
   c.status.textContent="";
  }catch{fail(c)}
  finally{c.pending=false;if(c.again){c.again=false;refresh(c)}}
 }
 async function connect(c){
  try{
   const session=staff?await requireAdminSession():(await c.api.auth.getSession()).data.session;
   if(active!==c)return;
   if(!session?.user||session.user.is_anonymous){
    if(staff)throw Error();
    c.status.textContent=txt("سجّلي الدخول لفتح محادثة خاصة.","Sign in for private support.","יש להתחבר לשיחה פרטית.");
    c.view.append(button(txt("تسجيل الدخول","Sign in","כניסה"),()=>{close();openCustomerAccount()}));
    return;
   }
   c.actor=session.user.id;
   c.subscription=c.api.auth.onAuthStateChange((event,next)=>{
    if(active===c&&(!next||next.user.id!==c.actor))close();
   }).data.subscription;
   if(!staff)c.target=c.actor;
   if(staff){
    const {data,error}=await c.api.from("admin_work").select("title,body,english,hebrew").eq("kind","reply").neq("state","cancelled");
    if(active!==c)return;
    const list=data||[];
    c.replies.append(option(txt("إدراج رد","Insert reply","הוספת תשובה"),""),...list.map((r,i)=>option(r.title,String(i))));
    c.replies.onchange=()=>{
     const r=list[c.replies.value];if(!r)return;
     const text=txt(r.body,r.english||r.body,r.hebrew||r.body);
     c.input.setRangeText(text,c.input.selectionStart,c.input.selectionEnd,"end");
     c.input.focus();c.replies.value="";
    };
    c.replies.disabled=!!error||!list.length;
    c.product.append(option(txt("بدون بطاقة","No product","ללא מוצר"),""),...products.filter(p=>p.is_active&&!p.archived_at).map(p=>option(p.name,p.id)));
   }
   await refresh(c);
   if(active!==c)return;
   c.timer=setInterval(()=>refresh(c),20000);
   c.channel=c.api.channel("support-"+crypto.randomUUID()).on("postgres_changes",{event:"*",schema:"public",table:"support_threads",...(staff?{}:{filter:"customer=eq."+c.actor})},()=>refresh(c)).subscribe(state=>{if(state==="SUBSCRIBED")refresh(c)});
  }catch{fail(c)}
 }
 function open(){
  if(active){refresh(active);return}
  const view=staff?byId("page-inbox"):node("dialog");
  view.classList.add("support-view");view.setAttribute("translate","no");
  const c=active={view,api:staff?sb:getCustomerSupabase(),rows:[],feed:node("div"),status:node("p"),form:node("form"),input:node("textarea"),people:node("select"),replies:node("select"),product:node("select")};
  const head=node("div");head.className="support-head";
  const title=txt("محادثة مع الفريق","Team chat","שיחה עם הצוות");
  view.setAttribute("aria-label",title);
  head.append(node("strong",title));
  if(!staff){
   document.body.append(view);
   view.onclose=()=>{if(c===active)close()};
   head.append(button(txt("إغلاق","Close","סגירה"),()=>view.close()));
   view.showModal();
  }
  view.append(head);
  if(staff){
   c.people.setAttribute("aria-label",title);
   view.append(c.people);
   c.people.onchange=()=>{
    if(c.input.value&&!confirm(txt("تجاهل المسودة؟","Discard draft?","למחוק טיוטה?"))){c.people.value=c.target||"";return}
    c.input.value="";c.product.value="";c.target=c.people.value;c.rows=[];c.thread=null;c.canPage=false;
    c.feed.replaceChildren();c.form.hidden=true;c.more.hidden=true;refresh(c);
   };
  }else view.append(node("small",txt("هذه المحادثة مع موظف ولا تُرسل إلى Elara. تجنبي معلومات الدفع وكلمات المرور.","This chat goes to staff only. Do not share passwords or payment information.","השיחה מיועדת לצוות בלבד. אין לשלוח סיסמאות או פרטי תשלום.")));
  c.more=button(txt("رسائل أقدم","Earlier messages","הודעות קודמות"),async()=>{
   c.more.disabled=true;
   try{
    const target=c.target;
    const older=await rpc(c,"history",{cursor_id:c.rows[0].id});
    if(c.target!==target)return;
    c.rows.unshift(...older);c.canPage=older.length===50;paint(c,"older");
   }catch{fail(c)}finally{c.more.disabled=false}
  });
  c.more.hidden=true;
  c.feed.className="support-feed";c.feed.setAttribute("role","log");c.feed.tabIndex=0;
  c.status.setAttribute("role","status");
  c.form.hidden=true;c.input.rows=2;c.input.maxLength=1200;c.input.required=true;c.input.dir="auto";
  c.input.placeholder=txt("اكتب رسالة","Write a message","כתיבת הודעה");
  c.input.setAttribute("aria-label",c.input.placeholder);
  const send=node("button",txt("إرسال","Send","שליחה"));send.type="submit";
  if(staff){
   c.replies.setAttribute("aria-label",txt("الردود السريعة","Quick replies","תשובות מהירות"));
   c.product.setAttribute("aria-label",txt("بطاقة منتج","Product card","כרטיס מוצר"));
   c.form.append(c.replies,c.product);
  }
  c.form.append(c.input,send);
  c.form.onsubmit=async e=>{
   e.preventDefault();
   const message=c.input.value.trim(),product=c.product.value||null;
   if(!message||message.length>1200||!c.target||send.disabled)return;
   const signature=JSON.stringify([c.target,message,product]);
   if(c.last!==signature){c.key=crypto.randomUUID();c.last=signature}
   send.disabled=c.input.disabled=c.people.disabled=c.product.disabled=true;
   try{
    await rpc(c,"send",{message,request_id:c.key,product});
    c.input.value="";c.product.value="";c.last=null;c.feed.scrollTop=c.feed.scrollHeight;
    await refresh(c);
   }catch{fail(c)}
   finally{send.disabled=c.input.disabled=c.people.disabled=c.product.disabled=false;c.input.focus()}
  };
  view.append(c.more,c.feed,c.form,c.status);
  c.observer=new IntersectionObserver(entries=>{
   if(c!==active||document.hidden||!c.thread)return;
   const id=Math.max(0,...entries.filter(e=>e.isIntersecting&&e.target.isConnected).map(e=>Number(e.target.dataset.incoming)));
   if(id>(staff?c.thread.team_seen:c.thread.customer_seen))rpc(c,"seen",{cursor_id:id}).catch(()=>fail(c));
  },{root:c.feed,threshold:0.1});
  connect(c);
 }
 window.addEventListener("online",()=>{if(active)refresh(active)});
 document.addEventListener("visibilitychange",()=>{if(active&&!document.hidden)refresh(active)});
 window.addEventListener("pagehide",close);
 if(!staff){
  const launch=byId("supportLaunch");
  const label=()=>launch.textContent=txt("محادثة مع موظف","Talk to staff","שיחה עם נציג");
  label();new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  launch.onclick=()=>{toggleEspozaAssistant(false);open()};
 }
 return {open,close};
})();
