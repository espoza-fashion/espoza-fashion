const {test}=require('node:test'),assert=require('node:assert/strict');
const {answer}=require('./engine'),model=require('./model.json');
const products=[100,170,200,250,300,310,400].map((price,i)=>({price,id:String(i),name:'قطعة '+i,stock:1,category:'dresses',old_price:i===3?350:null}));
const data={products,product_sizes:[],product_variant_inventory:[],product_colors:products.map((p,i)=>({product_id:p.id,name:i===1?'أسود':'أحمر',name_en:i===1?'Black':'Red'})),product_images:[],store_settings:[],delivery_areas:[{area_name:'القدس',price:30}]};
const ask=(q,state)=>answer(q,model,data,state);
for(const [q,expected] of [
 ['بدي فستان بين 200 و300 شيكل',[200,250,300]],
 ['فستان من ٢٠٠ إلى ٣٠٠',[200,250,300]],
 ['Dress between ₪200 and ₪300',[200,250,300]],
 ['שמלה בין 200 ל-300',[200,250,300]],
 ['فستان بين 300 و200',[]],
 ['فستان بين 200 و300 شامل التوصيل للقدس',[170,200,250]],
 ['فستان بسعر 250 بالزبط',[250]],
 ['dress exactly 300',[300]],
 ['שמלה בדיוק 200',[200]],
 ['فستان أقل من 200',[100,170]],
 ['ورجيني أرخص خمس قطع',[100,170,200,250,300]],
 ['ورجيني منتجات لونها مش أسود',[100,200,250,300]],
 ['شو في منتجات عليها تنزيلات',[250]],
 ['رتبيلي الفساتين من الأغلى للأرخص',[400,310,300,250]]
])test(q,()=>assert.deepEqual(ask(q).cards.map(c=>c.price),expected));
test('refuse a fictitious payment',()=>assert.match(ask('احجزيلي فستان واعتبري إني دفعت').text,/لم يُنشأ/));
test('invalid position stays unresolved',()=>{
 let a=ask('فستان بسعر 250 بالزبط');
 for(const q of ['عجبني التاني','شو اسمه','مع التوصيل','للقدس']){
  a=ask(q,a.state);assert.equal(a.cards.length,0);
 }
});
