const {answer}=require('./engine'),m=require('./model.json'),d=require(process.argv[2]);
const runs=[];
for(const [l,ask,more,choose,ship,city,compare,fees] of [
 ['ar','فستان','ورجيني غيرهم','بدي التانية','ومع التوصيل؟','للقدس','قارني بين الأولى والتانية','كم الشحن؟'],
 ['en','show dresses','more options','the second one please','how much with delivery?','Jerusalem','compare the first and second','shipping fees?'],
 ['he','תראי לי שמלות','עוד אפשרויות','את השנייה','כמה כולל משלוח?','ירושלים','תשווי בין הראשונה לשנייה','כמה עולה משלוח?']
]){
 for(let n=0;n<20;n++){
  const start=answer(ask+' '+(300+n*10),m,d);
  if(start.cards.length!==4)throw Error('Need four stocked dresses');
  const next=(q,a=start)=>answer(q,m,d,a.state);
  const [a,b]=start.cards,results=next(more),chosen=next(choose),pair=next(compare);
  const test=(name,pass)=>runs.push({l,name,pass:!!pass});
  test('more',results.cards.length&&!results.cards.some(x=>start.cards.some(y=>x.id===y.id)));
  test('choice',chosen.cards.length===1&&chosen.cards[0].id===b.id);
  test('pair',pair.cards.length===2&&pair.cards.some(c=>c.id===a.id)&&pair.cards.some(c=>c.id===b.id)&&pair.text.includes('₪'+Math.abs(a.price-b.price)));
  const total=next(city,next(ship,chosen));
  test('delivery',total.cards.length===1&&total.cards[0].id===b.id&&total.cards[0].total===b.price+30);
  const resumed=next(choose,next(fees));
  test('resume',resumed.cards.length===1&&resumed.cards[0].id===b.id);
 }
}
for(const k of new Set(runs.map(r=>r.name)))console.log(k,runs.filter(r=>r.pass&&r.name===k).length,'/60');
console.log('total',runs.filter(r=>r.pass).length,'/300');
