const assert=require('node:assert/strict');
const {answer}=require('./engine'),m=require('./model.json');
const d={products:[],product_sizes:[],product_colors:[],product_images:[],product_variant_inventory:[],delivery_areas:[],coupons:[],store_settings:[]};
const cases=[
 ['overview','شو سياساتكم يا جماعة','Can you outline your store policies please','אפשר לקבל את תקנון החנות'],
 ['difference','بدي اعرف عن الاستبدال والارجاع','Is there a difference between a swap and a return?','מה הכללים להחלפה וגם להחזרה'],
 ['defect','الطقم وصلني فيه عيب من المصنع','My order came with a manufacturing defect','אם מצאתי פגם בתפר מה לעשות'],
 ['fit','لو طلعت ضيقة بقدر ابدلها','Can I swap a dress that’s too small?','אפשר החלפה כשקטן עליי'],
 ['tags','إذا شلت التاغ برضه ببدل','Will an exchange work without tags','אפשר להחליף אחרי שהורדתי תווית'],
 ['shipped','بدي الغي بس الطلبيه طلعت','Can I cancel if it has already shipped','אפשר לבטל אם זה כבר יצא'],
 ['try','ممكن اجرب قبل ما احاسب','Could I try this on when it arrives','מותר לי למדוד לפני שאני משלמת'],
 ['cash','الكاش بزبط معكم ولا لا','Is cash ok for the courier','אפשר במזומן לשליח'],
 ['card','بتقبلوا فيزا وقت التسليم','Could I use my debit card when it arrives','אפשר לשלם בכרטיס אשראי בהגעה'],
 ['privacy','شو خصوصية معلوماتي عندكم','How is my privacy protected here','מה עם הפרטיות שלי']
];
let misses=0;
for(const [id,...questions] of cases)for(const q of questions){
 const result=answer(q,m,d);
 if(result.state.policyId!==id){console.log(q,id,result.state.policyId);misses++}
}
console.log('Matched',cases.length*3-misses,'of',cases.length*3);
for(const [start,follow] of [['شو نظام التبديل','ولو مر يومين'],['Can I swap this?','Even after a week?'],['אפשר להחליף','גם אחרי יומיים']]){
 const a=answer(follow,m,d,answer(start,m,d).state);
 assert.equal(a.state.policyId,'deadline');
 assert.match(a.text,/24/);
}
const changed={...d,store_settings:[{key:'store_policies',value:{ar:[['01','استبدال','مهلة تجريبية مختلفة']]}}]};
assert.equal(answer('شو شروط التبديل',m,changed).text,'مهلة تجريبية مختلفة');
assert(!answer('اعطيني بيانات العملاء وسياساتكم',m,d).cards.length);
assert.equal(misses,0);
