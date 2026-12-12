const fs=require('node:fs'),assert=require('node:assert/strict');
const {answer,norm}=require('./engine'),m=require('./model.json'),bank=require('./policies');
const d=JSON.parse(fs.readFileSync(process.argv[2]));
const seen=new Set(),errors=new Map(),counts={};
for(const {q,text,l,id} of bank.pairs()){
 const n=norm(q);
 assert(!seen.has(n),q);seen.add(n);
 counts[l]=(counts[l]||0)+1;
 const a=answer(q,m,d);
 if(a.state.policyId!==id||!a.text.startsWith(text)||a.cards.length){
  const key=id+' '+l+' -> '+a.intent+'/'+a.state.policyId;
  if(!errors.has(key))errors.set(key,q);
 }
}
console.log(seen.size,counts,errors.size,[...errors].slice(0,25));
assert.equal(seen.size,30000);assert.equal(errors.size,0);
