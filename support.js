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
  c.resetMedia?.();
  clearInterval(c.timer);clearInterval(c.pulse);clearTimeout(c.hideTyping);
  if(c.channel)c.api.removeChannel(c.channel).catch(()=>{});
  c.subscription?.unsubscribe();
  c.observer?.disconnect();
  c.view.replaceChildren();
 }
 function fail(c){
  if(c===active)c.status.textContent=txt("تعذّر الاتصال. تحقق من الشبكة أو تسجيل الدخول ثم أعد المحاولة.","Check your connection and sign-in, then retry.","בדקו את החיבור ואת הכניסה ונסו שוב.");
 }
 async function ensureThread(c){
  if(!staff&&c.guest&&!c.target){
   c.starting??=startGuest(c).finally(()=>c.starting=null);
   await c.starting;
   c.resetChat.hidden=false;
   if(active!==c)throw Error();
  }
 }
 function guestHeaders(c){
  return c.guest?{"X-Guest-Thread":"1",...(c.secret?{"X-Guest-Key":c.secret}:{})}:{};
 }
 async function rpc(c,action,extra={}){
  if(!staff&&c.guest&&!c.target)await ensureThread(c);
  const result=await c.api.rpc(c.guest?"espoza_guest_desk":"espoza_support",{action,target:c.target,...(c.secret?{secret:c.secret}:{}),...extra});
  if(result.error||active!==c)throw Error();
  return result.data;
 }
 async function download(c,id,trigger){
  trigger.disabled=true;
  try{
   const target=c.target;
   const {data,error}=await c.api.functions.invoke("espoza-support-media",{headers:{...guestHeaders(c),"X-Thread":target,"X-Message":String(id)},body:{}});
   if(error||!data.url||!data.type)throw Error();
   if(active!==c||c.target!==target||!trigger.isConnected)return;
   const url=new URL(data.url);
   if(url.origin!==new URL(c.api.supabaseUrl).origin||!url.pathname.includes("/storage/v1/object/sign/espoza-private-support/"))throw Error();
   const el=node(data.type.startsWith("image/")?"img":data.type.startsWith("audio/")?"audio":"video");
   if(el.tagName==="IMG"){el.alt=txt("صورة مرفقة","Attached image","תמונה מצורפת");el.referrerPolicy="no-referrer"}
   else{el.controls=true;el.preload="metadata";el.playsInline=true}
   el.onerror=()=>{el.replaceWith(trigger);trigger.disabled=false};
   el.src=url.href;
   trigger.replaceWith(el);
  }catch{trigger.disabled=false;fail(c)}
 }
 async function photo(file){
  const bitmap=await createImageBitmap(file);
  try{
   const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
   const canvas=node("canvas");
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),"image/jpeg",0.84));
  }finally{bitmap.close()}
 }
 function stopMic(c){
  clearTimeout(c.stopTimer);
  if(c.recorder?.state==="recording")c.recorder.stop();
  c.stream?.getTracks().forEach(track=>track.stop());
 }
 function attachments(c){
  const box=node("details"),summary=node("summary",staff?txt("مرفقات","Attach","צירוף"):txt("صورة أو فيديو أو صوت","Photo, video or audio","תמונה, סרטון או שמע"));
  const file=node("input");
  file.type="file";file.accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/mp4,audio/ogg,audio/webm";
  file.setAttribute("aria-label",summary.textContent);
  const note=node("small",txt("الفيديو حتى 5 م.ب والصوت والصور 2 م.ب. أزل أي معلومات خاصة قبل الإرسال.","Video up to 5 MB. Audio and images up to 2 MB. Remove private details before sending.","וידאו עד 5 מ״ב, תמונה ושמע עד 2 מ״ב. הסירו מידע פרטי לפני שליחה."));
  const info=node("p");info.setAttribute("role","status");
  const preview=node("div");
  const ready=txt("تسجيل صوتي","Record voice","הקלטת קול");
  const record=button(ready,async()=>{
   if(c.recorder?.state==="recording"){stopMic(c);return}
   record.disabled=true;
   const target=c.target;
   try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(active!==c||target!==c.target){stream.getTracks().forEach(t=>t.stop());return}
    c.stream=stream;
    const chunks=[];
    const type=["audio/webm","audio/mp4","audio/ogg"].find(t=>MediaRecorder.isTypeSupported(t));
    if(!type)throw Error();
    const recorder=c.recorder=new MediaRecorder(stream,{mimeType:type});
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    recorder.onstop=()=>{
     stream.getTracks().forEach(t=>t.stop());record.textContent=ready;
     if(active===c&&target===c.target&&c.recorder===recorder)prepare(new Blob(chunks,{type}));
    };
    recorder.start();record.textContent=txt("إيقاف التسجيل","Stop recording","עצירת הקלטה");
    c.stopTimer=setTimeout(()=>stopMic(c),60000);
   }catch{stopMic(c);info.textContent=txt("تعذر التسجيل. تحقق من إذن الميكروفون.","Recording unavailable. Check microphone permission.","יש לבדוק את הרשאת המיקרופון.")}
   finally{record.disabled=false}
  });
  record.hidden=!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder;
  const upload=button(txt("إرسال المرفق","Send attachment","שליחת קובץ"),async()=>{
   if(!c.file||(!c.target&&staff)||c.uploading)return;
   c.uploading=true;upload.disabled=file.disabled=record.disabled=cancel.disabled=c.people.disabled=true;
   info.textContent="…";
   try{
    await ensureThread(c);
    const {error,data}=await c.api.functions.invoke("espoza-support-media",{body:c.file,headers:{...guestHeaders(c),"Content-Type":c.file.type,"X-Ticket":c.ticket,"X-Thread":c.target}});
    if(error||!data?.ok)throw Error();
    c.resetMedia();box.open=false;await refresh(c);
   }catch{info.textContent=txt("لم يُرسل المرفق. تحقق من النوع والاتصال ثم أعد المحاولة.","Attachment failed. Check format and connection, then retry.","השליחה נכשלה. בדקו פורמט וחיבור ונסו שוב.")}
   finally{c.uploading=false;upload.disabled=file.disabled=record.disabled=cancel.disabled=c.people.disabled=false}
  });
  const cancel=button(txt("إلغاء","Cancel","ביטול"),()=>c.resetMedia());
  c.resetMedia=()=>{
   stopMic(c);c.recorder=null;
   if(c.preview)URL.revokeObjectURL(c.preview);
   c.file=null;c.ticket=null;file.value="";preview.replaceChildren();upload.hidden=cancel.hidden=true;info.textContent="";
  };
  async function prepare(blob){
   c.resetMedia();
   const ticket=c.ticket=crypto.randomUUID();
   try{
    if(!blob||!file.accept.split(",").includes(blob.type)||blob.size>5242880)throw Error();
    const img=blob.type.startsWith("image/");
    const data=img?await photo(blob):blob;
    if(data.size<16||data.size>(data.type.startsWith("video/")?5242880:2097152))throw Error();
    if(c.ticket!==ticket||active!==c)return;
    const media=node(img?"img":data.type.startsWith("video/")?"video":"audio");
    media.src=c.preview=URL.createObjectURL(data);
    media.controls=true;media.alt=summary.textContent;
    preview.replaceChildren(media);c.file=data;upload.hidden=cancel.hidden=false;
   }catch{info.textContent=txt("الملف غير مدعوم أو كبير جداً.","Unsupported or oversized file.","קובץ לא נתמך או גדול מדי.")}
  }
  file.onchange=()=>prepare(file.files[0]);
  box.ontoggle=()=>{if(!box.open)stopMic(c)};
  box.append(summary,note,file,record,preview,upload,cancel,info);
  c.resetMedia();
  return box;
 }
 async function presence(c,typing=null){
  if(!c.target||!c.thread?.last_id||!navigator.onLine||document.hidden||c!==active)return;
  const target=c.target;
  try{
   const {data,error}=await c.api.rpc("espoza_support_presence",{
    target,is_guest:!!c.guest,secret:c.secret||null,typing
   });
   if(error||!Number.isInteger(data)||c!==active||target!==c.target)return;
   clearTimeout(c.hideTyping);
   c.typing.hidden=data<=0;
   if(data>0)c.hideTyping=setTimeout(()=>{c.typing.hidden=true},Math.min(data,6)*1000);
  }catch{/* A missed indicator must not interrupt chat. */}
 }
 function watchInput(c){
  c.typing=node("small",staff?txt("العميل يكتب الآن…","Customer is typing…","הלקוח מקליד…"):txt("الموظف يكتب الآن…","Staff is typing…","הנציג מקליד…"));
  c.typing.className="desk-typing";
  c.typing.hidden=true;
  c.input.addEventListener("input",()=>{
   if(!c.input.value){c.lastPulse=0;presence(c,false);return}
   if(!c.lastPulse||Date.now()-c.lastPulse>2500){c.lastPulse=Date.now();presence(c,true)}
  });
  c.pulse=setInterval(()=>presence(c),3500);
 }
 function translation(row,el){
  if(!window.Translator||row.message==="📎"||row.staff===staff)return;
  const targetLanguage=document.documentElement.lang;
  const sourceLanguage=/[\u0590-\u05ff]/.test(row.message)?"he":/[\u0600-\u06ff]/.test(row.message)?"ar":"en";
  if(sourceLanguage===targetLanguage)return;
  const translated=node("p");translated.dir="auto";translated.hidden=true;
  const toggle=button(txt("ترجمة على الجهاز","Translate on device","תרגום במכשיר"),async()=>{
   if(translated.textContent){translated.hidden=!translated.hidden;return}
   toggle.disabled=true;
   let translator;
   try{
    const config={sourceLanguage,targetLanguage};
    if(await Translator.availability(config)==="unavailable")throw Error();
    translator=await Translator.create(config);
    translated.textContent=await translator.translate(row.message);
    toggle.textContent=txt("إظهار الترجمة أو إخفاؤها","Toggle translation","הצגת תרגום או הסתרה");
   }catch{
    translated.textContent=txt("الترجمة المحلية غير متاحة لهذه اللغة.","Local translation unavailable for this language.","תרגום מקומי אינו זמין לשפה זו.");
   }finally{translator?.destroy?.();translated.hidden=false;toggle.disabled=false}
  });
  toggle.className="desk-translate";
  el.append(toggle,translated);
 }
 function bubble(c,row){
  const el=node("article");
  el.className=row.staff===staff?"support-own":"";
  const message=node("p",row.message);message.dir="auto";
  if(row.message==="📎"){
   const load=button(txt("عرض المرفق","View attachment","הצגת קובץ"),()=>download(c,row.id,load));
   el.append(load);
  }else el.append(message);
  const p=row.product_card;
  if(p){
   const card=node("strong",p.name+" · ₪"+p.price);
   const sizes=node("div",(p.sizes||[]).map(s=>s.size+" × "+(s.stock??"—")).join(" / "));
   el.append(card,sizes);
  }
  const receipt=row.staff===staff&&row.id<=(staff?c.thread.customer_seen:c.thread.team_seen);
  el.append(node("small",new Date(row.created_at).toLocaleString(document.documentElement.lang,{dateStyle:"short",timeStyle:"short"})+(receipt?" · "+txt("قُرئت","Read","נקראה"):"")));
  translation(row,el);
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
  if(!c.rows.length&&!staff){
   const empty=node("div");empty.className="support-welcome";
   const greeting=node("div");greeting.className="desk-greeting";
   greeting.append(node("b",txt("فريق إسبوزا","Espoza team","צוות אספוזה")),
     node("p",txt("أهلاً فيكِ، كيف نقدر نساعدكِ اليوم؟","Welcome! How can we help you today?","ברוכה הבאה! איך נוכל לעזור לך היום?")));
   empty.append(greeting);
   const topics=node("div");
   for(const [label,draft] of [
    [txt("اختيار المقاس","Sizing","בחירת מידה"),txt("مرحباً، أحتاج مساعدة في اختيار المقاس المناسب.","Hello, I need help choosing a size.","שלום, אשמח לעזרה בבחירת מידה.")],
    [txt("متابعة طلبي","My order","ההזמנה שלי"),txt("مرحباً، أرغب في متابعة طلبي.","Hello, I’d like to check on my order.","שלום, אשמח לבדוק את מצב ההזמנה.")],
    [txt("التبديل والإرجاع","Returns","החלפות והחזרות"),txt("مرحباً، كيف يمكنني تبديل قطعة أو إرجاعها؟","Hello, how do I exchange or return an item?","שלום, איך אפשר להחליף או להחזיר פריט?")]
   ])topics.append(button(label,()=>{
    if(!c.input.value.trim())c.input.value=draft;
    c.input.focus();
   }));
   topics.className="desk-topics";
   empty.append(topics);c.feed.append(empty);
  }
  c.feed.scrollTop=scroll==="older"?top+c.feed.scrollHeight-before:bottom||scroll==="end"?c.feed.scrollHeight:top;
 }
 function removal(c,head){
  const dialog=node("dialog"),title=node("strong"),note=node("p"),actions=node("div");
  dialog.className="erase-dialog";
  dialog.setAttribute("aria-labelledby","erase-title");
  title.id="erase-title";
  c.trash=false;
  c.toggleTrash=button("",()=>{
   if(c.target||c.removing)return;
   c.trash=!c.trash;refresh(c);
  });
  c.toggleTrash.hidden=true;c.toggleTrash.className="erase-chat";
  let snapshot;
  c.erase=button(txt("حذف المحادثة","Delete chat","מחיקת שיחה"),()=>{
   if(!c.target||!c.thread?.last_id||c.uploading||c.removing)return;
   snapshot={thread_id:c.target,is_guest:!!c.guest,expected_last:c.thread.last_id,restore:c.trash};
   note.textContent=c.trash?txt("إرجاع المحادثة إلى الوارد؟","Return this chat to the inbox?","להחזיר את השיחה לתיבה?"):
    txt("ستُنقل إلى المحذوفات في لوحة الإدارة فقط. يبقى السجل والمرفقات عند الزبون، وتعود المحادثة عند وصول رسالة جديدة.",
    "Move to admin trash. The customer keeps the history and files. A new message returns it to the inbox.",
    "העברה לסל בממשק הניהול בלבד. ההיסטוריה והקבצים יישארו ללקוח. הודעה חדשה תחזיר את השיחה.");
   confirmDelete.textContent=c.trash?txt("استرجاع","Restore","שחזור"):txt("نقل للمحذوفات","Move to trash","העברה לסל");
   title.textContent=c.erase.textContent+" #"+c.target.slice(0,8)+"؟";
   dialog.showModal();cancel.focus();
  });
  c.erase.hidden=true;c.erase.className="erase-chat";
  const cancel=button(txt("إلغاء","Cancel","ביטול"),()=>dialog.close());
  const confirmDelete=button("",async()=>{
   dialog.close();
   if(active!==c||c.removing||c.target!==snapshot.thread_id)return;
   c.removing=true;c.people.disabled=c.erase.disabled=c.form.inert=true;
   try{
    const result=await c.api.rpc("espoza_chat_trash",snapshot);
    if(active!==c)return;
    if(result.error)throw Error();
    if(result.data!==true){
     toast(txt("تغيّرت المحادثة. راجع الرسائل قبل الحذف.","Chat changed. Review before deleting.","השיחה השתנתה. בדקו לפני מחיקה."),"error");
     return;
    }
    clearThread(c);
    toast(c.trash?txt("تم الاسترجاع","Restored","שוחזר"):txt("نُقلت للمحذوفات","Moved to trash","הועבר לסל"));
    c.trash=false;
   }catch{
    if(active===c)toast(txt("تعذّر تأكيد الحذف. حدّث القائمة.","Deletion unconfirmed. Refresh the list.","המחיקה לא אושרה. רעננו."),"error");
   }finally{
    c.removing=false;c.people.disabled=c.erase.disabled=c.form.inert=false;
    refresh(c);
   }
  });
  actions.append(cancel,confirmDelete);dialog.append(title,note,actions);head.append(c.toggleTrash,c.erase,dialog);
 }
 function clearThread(c){
  c.erase.hidden=true;c.typing.hidden=true;c.lastPulse=0;
  c.resetMedia();c.input.value="";c.product.value="";c.target="";c.people.value="";
  c.rows=[];c.thread=null;c.canPage=false;c.last=null;
  c.feed.replaceChildren();c.form.hidden=true;c.more.hidden=true;
 }
 async function refresh(c){
  if(c!==active||document.hidden)return;
  if(c.pending){c.again=true;return}
  c.pending=true;
  try{
   let data=[];
   if(!staff&&c.guest){
    if(!c.target)return;
    data.push(await rpc(c,"state"));
   }else{
   let query=c.api.from("support_threads").select("customer,updated_at,last_id,team_seen,customer_seen").order("updated_at",{ascending:false});
   if(!staff)query=query.eq("customer",c.actor);
   const {data:members,error}=await query;
   if(error||active!==c)throw Error();
   data.push(...members.filter(m=>!staff||m.last_id>0));
   }
   if(staff){
    const [guests,removed]=await Promise.all([
     c.api.rpc("espoza_guest_desk",{action:"inbox",target:null}),c.api.rpc("espoza_chat_trash",{})
    ]);
    if(active!==c)return;
    if(guests.error||removed.error)throw Error();
    data.push(...guests.data);
    const trash=new Map((removed.data||[]).filter(Array.isArray).map(([id,guest,last])=>[id+guest,last]));
    const inTrash=row=>trash.get(row.customer+!!row.guest)===row.last_id;
    const hasTrash=data.some(inTrash);
    c.view.querySelector(".support-head strong").textContent=c.trash?txt("المحذوفات","Trash","סל"):txt("صندوق الرسائل","Inbox","תיבת הודעות");
    c.toggleTrash.textContent=c.trash?txt("الوارد","Inbox","דואר נכנס"):txt("المحذوفات","Trash","סל");
    c.toggleTrash.hidden=!!c.target||(!hasTrash&&!c.trash);
    c.erase.textContent=c.trash?txt("استرجاع","Restore","שחזור"):txt("حذف المحادثة","Delete chat","מחיקת שיחה");
    data=data.filter(row=>inTrash(row)===c.trash);
    data.sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at));
    c.guestIds=new Set(guests.data.map(r=>r.customer));
    c.people.replaceChildren(option(txt("اختر محادثة","Select conversation","בחירת שיחה"),""),...data.map(r=>option((r.guest?txt("زائر ","Guest ","אורח "):"")+"\u2066#"+r.customer.slice(0,8)+"\u2069 · "+new Date(r.updated_at).toLocaleString(document.documentElement.lang,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}),r.customer)));
    c.people.value=c.target||"";
   }
   const target=c.target,thread=data.find(r=>r.customer===target);
   if(!target){c.status.textContent=data.length?"":txt("لا توجد محادثات.","No conversations.","אין שיחות.");return}
   if(staff&&!thread){clearThread(c);c.again=true;return}
   if(!c.thread||thread?.last_id!==c.thread.last_id){
    const rows=await rpc(c,"history");
    if(c.target!==target)return;
    // An empty or disjoint latest page may follow a deletion in another session.
    if(!rows.length||!rows.some(row=>row.id===c.rows.at(-1)?.id)){c.rows=[];c.canPage=false}
    const merged=new Map(c.rows.map(r=>[r.id,r]));
    rows.forEach(r=>merged.set(r.id,r));
    c.rows=[...merged.values()].sort((a,b)=>a.id-b.id);
    c.canPage=c.canPage||rows.length===50;
   }
   if(!c.thread||JSON.stringify(thread)!==JSON.stringify(c.thread)){
    c.thread=thread||{last_id:0};paint(c);
   }
   if(staff)c.erase.hidden=!thread?.last_id;
   c.form.hidden=staff&&c.trash;
   if(!c.input.value)c.status.textContent="";
  }catch(err){console.warn("Support request failed",err.name);fail(c)}
  finally{c.pending=false;if(c.again){c.again=false;refresh(c)}}
 }
 async function connect(c){
  try{
   const session=staff?await requireAdminSession():(await c.api.auth.getSession()).data.session;
   if(active!==c)return;
   if(!session?.user||session.user.is_anonymous){
    if(staff)throw Error();
    c.guest=true;
    try{
     const [id,key]=JSON.parse(sessionStorage.getItem("esp_guest_support")||"[]");
     if(/^[0-9a-f-]{36}$/.test(id)&&/^[0-9a-f]{64}$/.test(key)){c.target=id;c.secret=key}
    }catch{}
    c.secret??=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
    c.form.hidden=false;
    c.view.querySelector("small").textContent=txt("تواصلي كزائرة بلا حساب. احتفظي بهذا التبويب للعودة للرسائل، وتجنّبي مشاركة بيانات الدفع.","No account needed. Keep this tab to return to your messages. Do not share payment details.","אין צורך בחשבון. שמרו על הכרטיסייה כדי לחזור לשיחה. אין לשלוח פרטי תשלום.");
    const reset=button(txt("محادثة جديدة","New chat","שיחה חדשה"),()=>{
     if(!confirm(txt("لن تتمكني من العودة لهذه المحادثة. متابعة؟","You won’t be able to reopen this chat. Continue?","לא ניתן יהיה לחזור לשיחה. להמשיך?")))return;
     try{sessionStorage.removeItem("esp_guest_support")}catch{}
     close();open();
    });
    reset.hidden=!c.target;c.resetChat=reset;
    c.view.querySelector(".support-head").append(reset);
    if(!c.target)paint(c);else await refresh(c);
    if(c===active)c.timer=setInterval(()=>refresh(c),8000);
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
   c.timer=setInterval(()=>refresh(c),staff?8000:20000);
   c.channel=c.api.channel("support-"+crypto.randomUUID()).on("postgres_changes",{event:"*",schema:"public",table:"support_threads",...(staff?{}:{filter:"customer=eq."+c.actor})},()=>refresh(c)).subscribe(state=>{if(state==="SUBSCRIBED")refresh(c)});
  }catch(err){console.warn("Support request failed",err.name);fail(c)}
 }
 function open(){
  if(active){refresh(active);return}
  const view=staff?byId("page-inbox"):byId("desk");
  if(!staff&&!navigator.onLine){
   const box=node("div");box.className="desk-loading";
   box.append(node("p",txt("لا يوجد اتصال بالإنترنت.","You are offline.","אין חיבור לאינטרנט.")),button(txt("إعادة المحاولة","Retry","ניסיון חוזר"),()=>location.reload()));
   view.replaceChildren(box);return;
  }
  const api=staff?sb:getCustomerSupabase();
  if(!api)return;
  view.replaceChildren();
  view.classList.add("support-view");view.setAttribute("translate","no");
  const c=active={view,api,rows:[],feed:node("div"),status:node("p"),form:node("form"),input:node("textarea"),people:node("select"),replies:node("select"),product:node("select")};
  const head=node("div");head.className="support-head";
  const title=txt("محادثة مع موظف","Talk to staff","שיחה עם נציג");
  view.setAttribute("aria-label",title);
  head.append(node("strong",staff?txt("صندوق الرسائل","Inbox","תיבת הודעות"):title));
  view.append(head);
  if(staff){
   c.people.setAttribute("aria-label",title);
   view.append(c.people);removal(c,head);
   c.people.onchange=()=>{
    if(c.input.value&&!confirm(txt("تجاهل المسودة؟","Discard draft?","למחוק טיוטה?"))){c.people.value=c.target||"";return}
    const selected=c.people.value;
    clearThread(c);c.toggleTrash.hidden=true;
    c.people.value=c.target=selected;c.guest=c.guestIds?.has(selected);
    refresh(c);
   };
  }else view.append(node("small",txt("هذه المحادثة مع موظف ولا تُرسل إلى Elara. تجنبي معلومات الدفع وكلمات المرور.","This chat goes to staff only. Do not share passwords or payment information.","השיחה מיועדת לצוות בלבד. אין לשלוח סיסמאות או פרטי תשלום.")));
  c.more=button(txt("رسائل أقدم","Earlier messages","הודעות קודמות"),async()=>{
   c.more.disabled=true;
   try{
    const target=c.target;
    const first=c.rows[0].id;
    const older=await rpc(c,"history",{cursor_id:c.rows[0].id});
    if(c.target!==target||first!==c.rows[0]?.id)return;
    c.rows.unshift(...older);c.canPage=older.length===50;paint(c,"older");
   }catch(err){console.warn("Support request failed",err.name);fail(c)}finally{c.more.disabled=false}
  });
  c.more.hidden=true;
  c.feed.className="support-feed";c.feed.setAttribute("role","log");c.feed.tabIndex=0;
  c.status.setAttribute("role","status");
  c.form.hidden=true;c.input.rows=2;c.input.maxLength=1200;c.input.required=true;c.input.dir="auto";
  c.input.placeholder=txt("اكتب رسالة","Write a message","כתיבת הודעה");
  c.input.setAttribute("aria-label",c.input.placeholder);
  const send=node("button",txt("إرسال","Send","שליחה"));send.type="submit";
  send.setAttribute("aria-label",send.textContent);
  c.input.onkeydown=event=>{
   if(event.key==="Enter"&&!event.shiftKey&&!event.isComposing&&window.matchMedia("(pointer:fine)").matches){
    event.preventDefault();if(!send.disabled)c.form.requestSubmit();
   }
  };
  if(staff){
   c.replies.setAttribute("aria-label",txt("الردود السريعة","Quick replies","תשובות מהירות"));
   c.product.setAttribute("aria-label",txt("بطاقة منتج","Product card","כרטיס מוצר"));
   c.form.append(c.replies,c.product);
  }
  c.form.append(c.input,send,attachments(c));
  c.form.onsubmit=async e=>{
   e.preventDefault();
   const message=c.input.value.trim(),product=c.product.value||null;
   if(c.uploading||message==="📎"||!message||message.length>1200||(staff&&!c.target)||send.disabled)return;
   const signature=JSON.stringify([staff?c.target:"self",message,product]);
   if(c.last!==signature){c.key=crypto.randomUUID();c.last=signature}
   send.disabled=c.input.disabled=c.people.disabled=c.product.disabled=true;
   try{
    c.status.textContent=txt("جارٍ الإرسال…","Sending…","שולח…");
    await rpc(c,"send",{message,request_id:c.key,product});
    presence(c,false);c.lastPulse=0;
    c.input.value="";c.product.value="";c.last=null;c.feed.scrollTop=c.feed.scrollHeight;
    await refresh(c);
   }catch{
    c.status.textContent=txt("لم يتم تأكيد الإرسال. رسالتك محفوظة هنا، اضغطي إرسال لإعادة المحاولة.","Send not confirmed. Your draft is here. Press Send to retry.","השליחה לא אושרה. הטיוטה נשמרה כאן. נסו לשלוח שוב.");
   }
   finally{send.disabled=c.input.disabled=c.people.disabled=c.product.disabled=false;c.input.focus()}
  };
  watchInput(c);
  view.append(c.more,c.feed,c.typing,c.form,c.status);
  c.observer=new IntersectionObserver(entries=>{
   if(c!==active||document.hidden||!c.thread)return;
   const id=Math.max(0,...entries.filter(e=>e.isIntersecting&&e.target.isConnected).map(e=>Number(e.target.dataset.incoming)));
   if(!c.trash&&id>(staff?c.thread.team_seen:c.thread.customer_seen))rpc(c,"seen",{cursor_id:id}).catch(()=>fail(c));
  },{root:c.feed,threshold:0.1});
  connect(c);
 }
 window.addEventListener("online",()=>{if(active)refresh(active)});
 document.addEventListener("visibilitychange",()=>{if(active&&!document.hidden)refresh(active)});
 window.addEventListener("pagehide",close);
 if(!staff&&byId("desk")){
  open();
  window.addEventListener("pageshow",()=>{if(!active)open()});
  window.addEventListener("online",()=>{if(!active)open()});
 }
 return {open,close};
})();
