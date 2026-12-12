const {test}=require('node:test'),assert=require('node:assert/strict');
const {answer}=require('./engine'),model=require('./model.json');
const products=['ندى','سما','ورد','ليل'].map((name,i)=>({name,id:String(i+1),category:'dresses',price:100+i*20,stock:1}));
const data={products,product_sizes:[],product_variant_inventory:[],product_colors:[],product_images:[],store_settings:[]};
function dialogue(){
 let state={};
 return q=>{const a=answer(q,model,data,state);state=a.state;return a};
}
for(const [first,second,last] of [['مين عمل','الموقع','شو اسمه'],['طب مين سواه','قصدي المبرمج','شو اسمو'],['مين صممه','السايت','ايش اسمه بالزبط'],['who made it','the website','his name'],['מי עשה את זה','האתר','מה שמו']]){
 test(first,()=>{
  const ask=dialogue();
  assert.equal(ask(first).state.topic,'clarify');
  assert.match(ask(second).text,/Yousef Ajra/);
  assert.match(ask(last).text,/Yousef Ajra/);
 });
}
for(const photo of ['مين صور','مين صوّر الفساتين','مين اللي بيصورلكم القطع','طيب مين المصوره','مين اخد الصور','who took these pictures','מי צילם את השמלות']){
 test(photo,()=>{
  const ask=dialogue();
  ask('مين طور الموقع');
  const a=ask(photo);assert.equal(a.state.topic,'photo');assert.equal(a.cards.length,0);
  assert.doesNotMatch(ask('شو اسمو').text,/Yousef/);
  assert.equal(ask('ومين صاحب المتجر').state.topic,'founder');
 });
}
for(const [i,q] of ['الأولى','التانيه','الثالثة','الرابعة'].entries()){
 test(q,()=>{
  const ask=dialogue(),list=ask('ورجيني فساتين').cards;
  assert.equal(ask('شو اسمها').cards.length,0);
  assert.equal(ask(q).cards[0].id,list[i].id);
  assert.equal(ask('بكم هاد').cards[0].price,list[i].price);
 });
}
test('no attribution for an unrelated question',()=>{
 const ask=dialogue();ask('مين صمم الموقع');
 assert.equal(ask('مين صور فيلم تايتانيك').intent,'outside');
});
