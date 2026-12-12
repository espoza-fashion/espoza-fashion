if(local)model.then(async m=>{
 $('panel').hidden=true;$('guard').hidden=true;
 const initial={facts:[],examples:[],occasions:{},enabled:true,...m.approved};
 let draft=active()||structuredClone(initial);
 const versions=JSON.parse(localStorage.eiVersions||'[]');
 let queue=JSON.parse(localStorage.eiPending||'[]');
 for(const label of m.labels)$('label').add(new Option(label,label));
 function draw(){
  $('queue').replaceChildren();$('entries').replaceChildren();
  const item=(id,text,remove,edit)=>{
   const row=node('div','','row'),del=node('button','حذف','option');row.append(node('span',text),del);
   del.onclick=()=>{remove();draw()};
   if(edit){const b=node('button','مراجعة','option');b.onclick=edit;row.append(b)}
   $(id).append(row);
  };
  queue.forEach((q,i)=>item('queue',q,()=>{queue.splice(i,1);localStorage.eiPending=JSON.stringify(queue)},()=>{$('q').value=q}));
  for(const k of ['facts','examples'])draft[k].forEach((r,i)=>item('entries',r.join(' · '),()=>draft[k].splice(i,1),()=>{
   $('q').value=r[k==='facts'?0:1];if(k==='facts')$('fact').value=r[1];else $('label').value=r[0];
  }));
  for(const [id,tags] of Object.entries(draft.occasions))item('entries',id+' · '+tags.join(', '),()=>delete draft.occasions[id]);
  $('versions').replaceChildren();versions.forEach((v,i)=>$('versions').add(new Option(v.date,i)));
  $('versions').selectedIndex=versions.length-1;$('enabled').checked=draft.enabled;
 }
 $('enabled').onchange=()=>draft.enabled=$('enabled').checked;
 $('test').onclick=async()=>{
  const box=$('result');box.replaceChildren();
  try{const a=await run($('q').value,{},true);box.append(node('b',a.intent));render(box,a)}
  catch{box.textContent='تعذرت قراءة الكتالوج'}
 };
 function add(k){
  const q=$('q').value.trim(),v=$('fact').value.trim();
  if(!q||/@|\d{5}|https?:/.test(q+v)||k==='facts'&&(!v||blocked.test(norm(q))||/₪/.test(v)))return alert('راجعي السؤال والإجابة واحذفي البيانات الحساسة أو الأسعار.');
  const i=k==='facts'?0:1;
  draft[k]=draft[k].filter(x=>norm(x[i])!==norm(q));
  draft[k].push(i?[ $('label').value,q ]:[q,v]);draw();
 }
 $('example').onclick=()=>add('examples');$('correct').onclick=()=>add('facts');
 $('assign').onclick=()=>{
  const id=$('product').value;if(!id)return;
  draft.occasions[id]=[...new Set([...(draft.occasions[id]||[]),$('occasion').value])];draw();
 };
 function save(){
  versions.push({date:new Date().toISOString(),data:structuredClone(draft)});
  localStorage.eiVersions=JSON.stringify(versions);localStorage.eiApproved=JSON.stringify(draft);
  draw();$('notice').textContent='تم الاعتماد محليًا';
 }
 $('approve').onclick=()=>{if(confirm('هل راجعتِ صحة المحتوى وخلوّه من المعلومات الشخصية؟'))save()};
 $('rollback').onclick=()=>{const v=versions[$('versions').selectedIndex];if(v&&confirm('استعادة هذا الإصدار؟')){draft=structuredClone(v.data);save()}};
 $('download').onclick=()=>{
  const a=node('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(active()||initial)],{type:'application/json'}));a.download='approved.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 function models(){
  $('models').replaceChildren(new Option('النموذج المرفق',''));
  for(const key of Object.keys(localStorage).filter(x=>x.startsWith('eiModel:'))){
   const id=key.slice(8);$('models').add(new Option(id,id));
  }
  $('models').value=version||'';
 }
 $('importModel').onchange=async e=>{
  try{
   const file=e.target.files[0];if(!file||file.size>1000000)throw Error();
   const source=await file.text(),value=JSON.parse(source);
   if(!Array.isArray(value.labels)||!value.labels.includes('outside')||!value.vocab||!value.policies?.ar||!value.count)throw Error();
   classify('فساتين',value);
   const id=new Date().toISOString();
   localStorage.setItem('eiModel:'+id,source);models();$('models').value=id;
  }catch{$('notice').textContent='تعذر حفظ النموذج. تحققي من الملف ومساحة المتصفح.'}
 };
 $('switchModel').onclick=()=>{
  localStorage.setItem('eiSelected',$('models').value);location.reload();
 };
 models();draw();$('panel').hidden=false;
 try{for(const p of (await refresh()).products)$('product').add(new Option(p.name,p.id))}
 catch{$('notice').textContent='تعذرت قراءة المنتجات'}
});
