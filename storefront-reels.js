(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const dialog = $("reelViewer");
  const video = $("reelViewerVideo");
  const form = $("reelCommentForm");
  const like = $("reelLike");
  const copy = {
    ar:{reels:"الريلز",close:"إغلاق",prev:"الفيديو السابق",next:"الفيديو التالي",like:"إعجاب",unlike:"إلغاء الإعجاب",comments:"التعليقات",placeholder:"اكتبي تعليقًا…",post:"نشر",signIn:"سجّلي الدخول للتفاعل",empty:"كوني أول من يعلّق.",member:"عضوة إسبوزا",remove:"حذف تعليقي",error:"تعذّر إكمال العملية. حاولي مرة ثانية.",loading:"جارٍ تحميل التفاعلات…",identity:"اسمك الأول يظهر بجانب تعليقك."},
    en:{reels:"Reels",close:"Close",prev:"Previous reel",next:"Next reel",like:"Like",unlike:"Unlike",comments:"Comments",placeholder:"Write a comment…",post:"Post",signIn:"Sign in to interact",empty:"Be the first to comment.",member:"Espoza member",remove:"Delete my comment",error:"Something went wrong. Try again.",loading:"Loading interactions…",identity:"Your first name appears next to your comment."},
    he:{reels:"רילס",close:"סגירה",prev:"הסרטון הקודם",next:"הסרטון הבא",like:"לייק",unlike:"הסרת לייק",comments:"תגובות",placeholder:"כתבי תגובה…",post:"פרסום",signIn:"התחברי כדי להשתתף",empty:"היי הראשונה להגיב.",member:"חברה באספוזה",remove:"מחיקת התגובה שלי",error:"לא ניתן להשלים את הפעולה. נסי שוב.",loading:"טוענים תגובות ולייקים…",identity:"השם הפרטי שלך יופיע ליד התגובה."},
  };
  let feed=[];
  let index=0;
  let selection=0;
  let member=false;
  let engagement=null;
  let busy=false;
  let draft;
  let touchStart;
  const labels=()=>copy[document.documentElement.lang]||copy.ar;

  function renderComments() {
    const words=labels();
    const rows=$("reelCommentList");
    rows.replaceChildren();
    like.textContent=(engagement?.liked?"♥":"♡")+" "+(engagement?.likes??"—");
    like.setAttribute("aria-label",engagement?.liked?words.unlike:words.like);
    like.setAttribute("aria-pressed",String(!!engagement?.liked));
    $("reelCommentTitle").textContent=words.comments+(engagement?" · "+engagement.comment_count:"");
    if(!engagement)return;
    for(const comment of engagement.comments){
      const item=document.createElement("li");
      const author=document.createElement("strong");
      const message=document.createElement("p");
      author.textContent=comment.display_name||words.member;
      message.textContent=comment.message;
      message.dir="auto";
      item.append(author,message);
      if(comment.mine){
        const remove=document.createElement("button");
        remove.type="button";
        remove.className="reel-comment-remove";
        remove.textContent=words.remove;
        remove.addEventListener("click",()=>mutate("espoza_delete_my_reel_comment",{p_id:comment.id}));
        item.append(remove);
      }
      rows.append(item);
    }
    if(!engagement.comments.length){
      const empty=document.createElement("li");
      empty.textContent=words.empty;
      rows.append(empty);
    }
  }

  function renderLanguage(){
    const words=labels();
    const reel=feed[index];
    $("reelViewerTitle").textContent=words.reels;
    $("reelTitle").textContent=reel?.titles?.[document.documentElement.lang]||reel?.titles?.ar||reel?.titles?.en||reel?.titles?.he||words.reels;
    $("reelClose").setAttribute("aria-label",words.close);
    $("reelPrev").setAttribute("aria-label",words.prev);
    $("reelNext").setAttribute("aria-label",words.next);
    $("reelCommentInput").placeholder=words.placeholder;
    $("reelCommentInput").setAttribute("aria-label",words.placeholder);
    $("reelCommentSubmit").textContent=words.post;
    $("reelLogin").textContent=words.signIn;
    $("reelIdentity").textContent=words.identity;
    form.hidden=!member;
    $("reelLogin").hidden=member;
    renderComments();
  }

  async function refresh(reelId, request){
    try{
      const client=getCustomerSupabase();
      const [session,response]=await Promise.all([client.auth.getSession(),client.rpc("espoza_reel_engagement",{p_reel_id:reelId})]);
      if(request!==selection||!dialog.open)return;
      if(response.error||!response.data)throw response.error||new Error("Reel unavailable");
      member=!!session.data?.session;
      engagement=response.data;
      like.disabled=busy;
      $("reelStatus").textContent="";
      renderLanguage();
    }catch{
      if(request===selection&&dialog.open)$("reelStatus").textContent=labels().error;
    }
  }

  async function mutate(method,params,onSaved){
    if(!member){signIn();return;}
    if(busy)return;
    const reel=feed[index];
    const request=selection;
    busy=true;
    like.disabled=true;
    $("reelCommentSubmit").disabled=true;
    try{
      const {error}=await getCustomerSupabase().rpc(method,params);
      if(error)throw error;
      if(request!==selection)return;
      onSaved?.();
      await refresh(reel.id,request);
    }catch{
      if(request===selection)$("reelStatus").textContent=labels().error;
    }finally{
      busy=false;
      like.disabled=false;
      $("reelCommentSubmit").disabled=false;
    }
  }

  function show(position) {
    if(position<0||position>=feed.length||busy)return;
    index=position;
    const request=++selection;
    engagement=null;
    like.disabled=true;
    draft=null;
    form.reset();
    const reel=feed[index];
    const muted=video.muted||!video.currentSrc;
    video.pause();
    video.muted=muted;
    video.poster=metadataImageUrl(reel.poster_url);
    video.src=storeVideoUrl(reel);
    $("reelPrev").disabled=index===0;
    $("reelNext").disabled=index===feed.length-1;
    $("reelCount").textContent=(index+1)+" / "+feed.length;
    $("reelStatus").textContent=labels().loading;
    renderLanguage();
    video.play().catch(()=>{});
    refresh(reel.id,request);
  }

  function signIn(){
    dialog.close();
    openCustomerAccount();
  }

  $("reelClose").addEventListener("click",()=>dialog.close());
  $("reelPrev").addEventListener("click",()=>show(index-1));
  $("reelNext").addEventListener("click",()=>show(index+1));
  $("reelLogin").addEventListener("click",signIn);
  like.addEventListener("click",()=>{
    if(!engagement)return;
    mutate("espoza_set_reel_like",{p_reel_id:feed[index].id,p_liked:!engagement.liked});
  });
  form.addEventListener("submit",event=>{
    event.preventDefault();
    const input=$("reelCommentInput");
    const message=input.value.trim();
    if(!message||busy)return;
    if(draft?.message!==message)draft={message,id:crypto.randomUUID()};
    mutate("espoza_add_reel_comment",{p_reel_id:feed[index].id,p_id:draft.id,p_message:message},()=>{
      input.value="";
      draft=null;
    });
  });
  dialog.addEventListener("keydown",event=>{
    if(!["TEXTAREA","INPUT","VIDEO"].includes(event.target.tagName)){
      if(event.key==="ArrowDown"){event.preventDefault();show(index+1);}
      if(event.key==="ArrowUp"){event.preventDefault();show(index-1);}
    }
  });
  $("reelStage").addEventListener("touchstart",event=>{
    touchStart=event.touches.length===1?event.touches[0]:null;
  },{passive:true});
  $("reelStage").addEventListener("touchend",event=>{
    const end=event.changedTouches[0];
    if(touchStart&&end){
      const y=end.clientY-touchStart.clientY,x=end.clientX-touchStart.clientX;
      if(Math.abs(y)>62&&Math.abs(y)>Math.abs(x)*1.35)show(index+(y<0?1:-1));
    }
    touchStart=null;
  },{passive:true});
  dialog.addEventListener("close",()=>{
    selection++;
    video.pause();
    video.removeAttribute("src");
    video.load();
  });
  window.addEventListener("espoza:languagechange",()=>{if(dialog.open)renderLanguage();});
  window.EspozaReels=Object.freeze({
    open(list,id){
      const selected=list.findIndex(reel=>reel.id===id);
      if(selected<0||busy)return;
      feed=list.slice();
      member=false;
      if(!dialog.open)dialog.showModal();
      show(selected);
    },
  });
})();
