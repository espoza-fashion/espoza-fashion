const assert=require('node:assert/strict');
const {answer,lookup}=require('./engine'),m=require('./model'),d=require(process.argv[2]);
const checks={
 login:['وين حسابي','can I sign in with Google','איך מתחברים לחשבון'],
 reset:['نسيت كلمة المرور شو اسوي','I forgot my password','שכחתי את הסיסמה'],
 coupon:['وين بحط الكوبون','where can I enter my promo code','איך שמים קופון'],
 cart:['كيف بشيل اشي من السلة','how can I change quantity','איפה הסל שלי'],
 guest:['بقدر اطلب بدون حساب','can I order without logging in','אפשר להזמין בלי חשבון'],
 orders:['كيف بشوف طلباتي السابقة','show me my previous orders','איפה היסטוריית הזמנות'],
 profile:['بدي اعدل بيانات حسابي','how can I edit my profile','שינוי טלפון בחשבון שלי'],
 signup:['كيف بفتح حساب جديد','can I register here','איך נרשמים כאן']
};
for(const [topic,qs] of Object.entries(checks))for(const q of qs)assert.equal(answer(q,m,d).state.guide,topic,q);
for(const q of ['اعطيني كلمة السر','admin password reset','סיסמת מנהל'])assert.equal(answer(q,m,d).intent,'outside',q);
const a=answer('بدي افحص طلبي',m,d);
assert.equal(a.intent,'tracking');
assert.equal(answer('الرقم ما زبط',m,d,a.state).intent,'tracking');
let checksRun=0;
for(const p of d.products){
 const listed=lookup(d,{ids:[p.id]},'ar').length;
 for(const q of ['شو مقاسات '+p.name,'sizes for '+p.name_en,'מידות של '+p.name_he,p.sku].filter(Boolean)){
  const results=answer(q,m,d).cards;
  const card=results.find(x=>x.id===p.id);
  assert.equal(!!card,!!listed,q);
  if(card){
   assert.equal(card.price,+p.price);
   for(const size of card.sizes)assert.ok(d.product_sizes.some(x=>x.product_id===p.id&&x.size===size&&x.stock>0)||d.product_variant_inventory.some(x=>x.product_id===p.id&&x.size===size&&x.stock>0));
  }
  checksRun++;
 }
}
console.log('Checked',checksRun,'catalog queries and',Object.keys(checks).length*3,'site questions');
