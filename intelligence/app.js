const $=id=>document.getElementById(id);
const local=['localhost','127.0.0.1'].includes(location.hostname);
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;e.dir='auto';return e};
const version=local&&localStorage.getItem('eiSelected');
const saved=version&&localStorage.getItem('eiModel:'+version);
const model=saved?Promise.resolve(JSON.parse(saved)):fetch('model.json',{cache:'no-store'}).then(r=>r.json());
const active=()=>local?JSON.parse(localStorage.getItem('eiApproved')||'null'):null;
let data,last=0,inflight;
async function refresh(){
 if(data&&Date.now()-last<60000)return data;
 if(!inflight)inflight=snapshot().then(d=>{data=d;last=Date.now();return d}).finally(()=>{inflight=null});
 return inflight;
}
async function run(q,state={},test=false){
 const m=await model;
 const config=active()||m.approved;
 if(!test&&config.enabled===false)throw Error('disabled');
 return answer(q,m,await refresh(),state,config);
}
function render(parent,a){
 parent.append(node('div',a.text,'bubble'));
 const grid=node('div','','grid');
 const labels={ar:['المقاسات','الألوان','استكشفي القطعة'],en:['Sizes','Colours','View item'],he:['מידות','צבעים','לפריט']}[a.lang];
 for(const c of a.cards){
  const card=node('article');
  if(c.image){
   const url=new URL(c.image,'https://espoza-fashion.pages.dev');
   if(url.protocol==='https:'&&['raw.githubusercontent.com','espoza-fashion.pages.dev','opqbcfxqtmyebxsafeea.supabase.co'].includes(url.hostname)){
    const img=node('img');img.alt=c.name;img.loading='lazy';img.referrerPolicy='no-referrer';img.src=url;card.append(img);
   }
  }
  card.append(node('strong',c.name+' · ₪'+c.price));
  for(const [i,list] of [c.sizes,c.colors].entries())if(list.length)card.append(node('div',labels[i]+' · '+list.join(', ')));
  const link=node('a',labels[2]);link.href=c.url;link.target='_blank';link.rel='noopener noreferrer';card.append(link);grid.append(card);
 }
 parent.append(grid);
}
function review(q){
 if(!local||/@|https?:|\d{4}|[+]|(?:اسم[ي]|هاتف|عنواني|my name|address|שמי|כתובת)/i.test(q))return;
 if(!confirm('هل راجعتِ النص وتأكدتِ أنه سؤال تجريبي بلا بيانات شخصية وترغبين بإرساله لقائمة المراجعة المحلية؟'))return;
 const pending=JSON.parse(localStorage.eiPending||'[]');
 localStorage.eiPending=JSON.stringify([...new Set([...pending,q])].slice(-100));
}
if($('ask')){
 $('admin').hidden=!local;
 const box=$('messages'),form=$('ask'),input=form.querySelector('input');
 let state={};
 function reset(){
  state={};box.replaceChildren(node('div','أهلًا بكِ في Espoza. اختاري سؤالًا أو اكتبيه بالعربية أو الإنجليزية أو العبرية.','bubble'));
  for(const q of ['فستان حتى ٣٠٠','What is your exchange policy?','כמה עולה משלוח?']){
   const b=node('button',q,'option');b.onclick=()=>{input.value=q;form.requestSubmit()};box.append(b);
  }
 }
 reset();$('reset').onclick=reset;
 model.then(m=>{$('status').textContent='نسخة تطوير · '+m.count+' مثال تدريب · البحث عند الطلب'});
 form.onsubmit=async e=>{
  e.preventDefault();const q=input.value.trim();if(!q||$('reset').disabled)return;
  $('reset').disabled=form.querySelector('button').disabled=true;
  const user=node('div',q,'bubble user');box.append(user);input.value='';$('status').textContent='جارٍ التحقق…';
  try{
   const a=await run(q,state);state=a.state;render(box,a);
   $('status').textContent='آخر قراءة للكتالوج · '+new Date(last).toLocaleTimeString();
   if(local){const b=node('button','مراجعة السؤال','option');b.onclick=()=>review(q);box.append(b)}
  }catch(err){
   $('status').textContent=err.message==='disabled'?'المساعد متوقف':'تعذّرت قراءة البيانات · Data unavailable · המידע לא זמין';input.value=q;
  }finally{$('reset').disabled=form.querySelector('button').disabled=false;user.scrollIntoView({block:'start'})}
 };
}
