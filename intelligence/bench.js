const fs=require('fs'),{answer,norm}=require('./engine'),m=require('./model.json'),d=require(process.argv[2]),cases=require('./challenge.json');
const seen=new Set(['train','expanded','holdout'].flatMap(k=>fs.readFileSync(k+'.txt','utf8').trim().split('\n').flatMap(row=>row.split('|').slice(1).map(norm))));
const rows=cases.map(c=>{
 const {q,level,expected,lang}=c;
 if(seen.has(norm(q)))throw Error(q);seen.add(norm(q));
 const a=answer(q,m,d,c.context?answer(c.context,m,d).state:{}),intent=a.intent;
 let pass=intent===expected;
 const stock=p=>(p.stock==null||p.stock>0)&&d.product_sizes.some(s=>s.product_id===p.id&&s.stock>0&&(!c.size||c.size===s.size));
 if(c.product){
  const p=d.products.find(p=>p.id===c.product);
  pass&&=stock(p)?a.cards.some(r=>r.id===p.id&&r.price===+p.price):!a.cards.length;
 }
 if(c.cap||c.total){
  const fee=c.total?d.delivery_areas.find(x=>x.area_name_en===['West Bank','Jerusalem','Inside (48)'][c.area]).price:0;
  const eligible=d.products.filter(p=>stock(p)&&p.category===(c.category||'dresses')&&+p.price+fee<=(c.cap||c.total)&&(!c.black||d.product_colors.some(x=>x.product_id===p.id&&x.name_en==='Black')));
  pass&&=a.cards.length===Math.min(4,eligible.length)&&a.cards.every(r=>eligible.some(p=>p.id===r.id&&+p.price===r.price))&&(!c.total||a.text.includes('₪'+fee));
 }
 return {level,lang,q,expected,intent,pass};
});
for(const k of ['level','lang','expected'])for(const x of new Set(rows.map(r=>r[k]))){
 const s=rows.filter(r=>r[k]===x);console.log(x,s.length,s.filter(r=>r.intent===r.expected).length,s.filter(r=>r.pass).length);
}
console.log('total',rows.length,rows.filter(r=>r.intent===r.expected).length,rows.filter(r=>r.pass).length);
fs.writeFileSync(process.argv[3],rows.map(r=>[r.level,r.lang,r.q,r.expected,r.intent,+r.pass].join('\t')).join('\n')+'\n');
