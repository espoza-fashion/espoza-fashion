const fs=require('fs'),{answer,norm}=require('./engine'),m=require('./model.json'),d=require(process.argv[2]);
const seen=new Set([...require('./challenge.json').map(x=>norm(x.q)),...['train','holdout','expanded','unseen'].flatMap(k=>fs.readFileSync(k+'.txt','utf8').trim().split('\n').flatMap(row=>row.split('|').slice(1).map(norm)))]);
const rows=[];
for(const line of fs.readFileSync(process.argv[4]||'blind.txt','utf8').trim().split('\n')){
 const [expected,...questions]=line.split('|');
 for(const q of questions){
  if(seen.has(norm(q)))throw Error(q);
  seen.add(norm(q));
  const result=answer(q,m,d);
  rows.push([result.lang,q,expected,result.intent,Number(expected===result.intent)]);
 }
}
fs.writeFileSync(process.argv[3],rows.map(x=>x.join('\t')).join('\n')+'\n');
for(const k of ['ar','en','he','outside','all']){
 const data=rows.filter(x=>x[0]===k||x[2]===k||k==='all');
 console.log(k,data.filter(x=>x[4]).length,data.length);
}
