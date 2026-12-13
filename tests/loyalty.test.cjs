const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=file=>require("node:fs").readFileSync(file,"utf8");
const admin={setInterval(){}};
vm.runInNewContext(read("admin/operations.js"),admin);
test("private draft excludes simulated values and activation flags",()=>{
 const plan=admin.loyaltyPlan({spend:"10",threshold:"10",reward:"5",total:200,discount:25,enabled:true});
 assert.deepEqual({...plan},{spend:10,threshold:10,reward:5});
 assert.deepEqual({...admin.loyaltyExample(plan,200,25)},{points:17,value:5});
 assert.equal(admin.loyaltyExample({spend:.1},.3,.1).points,2);
 assert.equal(admin.loyaltyExample(plan,12,13),null);
});
test("reject incomplete, invalid or fractional point rules",()=>{
 for(const fields of [{spend:0},{spend:.001},{threshold:5},{reward:1},{referral:1.2},{gift:-1}])
  assert.equal(admin.loyaltyPlan({spend:10,...fields}),null);
});
test("clearing a coupon or entering another code supersedes pending validation",async()=>{
 const html=read("index.html");
 const input={value:"TEST"},message={};
 const ctx={accountEpoch:1,couponCheckId:0,appliedManualCoupon:null,$:id=>id==="cartCouponCode"?input:message,
  t:()=>({couponRemoved:"removed",couponInvalid:"invalid"}),renderCartModal(){},CUSTOMER_SUPABASE_KEY:"mock",
  getEspozaTurnstileToken:async()=>"mock",fetch:async()=>({ok:true,json:async()=>({coupon:null})})};
 vm.runInNewContext(html.slice(html.indexOf("async function applyCartCoupon()"),html.indexOf("function cartSubtotal()")),ctx);
 const first=ctx.applyCartCoupon();
 ctx.clearCartCoupon();
 input.value="TEST";
 await first;
 assert.equal(message.textContent,"removed");
 const next=ctx.applyCartCoupon();
 input.value="OTHER";
 await next;
 assert.equal(message.textContent,"removed");
 await ctx.applyCartCoupon();
 assert.equal(message.textContent,"invalid");
});
const edge=stripTypeScriptTypes(read("supabase/functions/validate-coupon/index.ts").replace(/^import .*$/m,""));
for(const host of ["espoza-fashion.pages.dev","espoza-fashion.github.io"]){
 test("coupon verification on "+host+" requires a matching challenge",async()=>{
  let serve,lookups=0;
  const origin="https://"+host;
  const challenge={hostname:host,action:"coupon",success:true};
  vm.runInNewContext(edge,{URL,Response,FormData,AbortSignal,Deno:{serve:fn=>serve=fn,env:{get:()=>"https://example.invalid"}},
   fetch:async url=>{
    if(String(url).includes("siteverify"))return Response.json(challenge);
    lookups++;
    return Response.json([{code:"TEST",id:1}]);
   }});
  const request=(method="POST")=>serve(new Request("https://example.invalid/",{method,headers:{origin},
    body:JSON.stringify({code:"TEST",turnstileToken:"test-challenge"})}));
  assert.equal((await request("OPTIONS")).headers.get("access-control-allow-origin"),origin);
  assert.equal((await (await request()).json()).coupon.code,"TEST");
  challenge.action="other";
  assert.equal((await request()).status,403);
  challenge.action="coupon";
  challenge.hostname=host.endsWith("dev")?"espoza-fashion.github.io":"espoza-fashion.pages.dev";
  assert.equal((await request()).status,403);
  assert.equal(lookups,1);
 });
}
