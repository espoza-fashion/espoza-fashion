const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const code=stripTypeScriptTypes(fs.readFileSync('supabase/functions/espoza-assistant/index.ts','utf8').replace(/^import .*;\n/m,''));
function handler(key,provider){
 let serve;
 const c={Request,Response,FormData,AbortSignal,console:{error(){}},
  Deno:{env:{get:name=>({SUPABASE_URL:'https://example.supabase.co',SUPABASE_ANON_KEY:'public',GEMINI_API_KEY:key,TURNSTILE_SECRET_KEY:'test-turnstile-secret'})[name]},serve:fn=>serve=fn},
  fetch:async(url,options)=>{
   const host=new URL(url).hostname;
   if(host==='challenges.cloudflare.com')return Response.json({success:true,hostname:'espoza-fashion.github.io',action:'elyra'});
   if(host==='generativelanguage.googleapis.com')return provider(options);
   return Response.json([]);
  }
 };
 c.URL=URL;
 vm.runInNewContext(code,c);
 return serve;
}
function request(message='اشرح لي المطر',history=[]){
 return new Request('https://example.test',{method:'POST',headers:{origin:'https://espoza-fashion.github.io','content-type':'application/json'},
  body:JSON.stringify({message,history,turnstileToken:'test-security-token'})});
}
test('missing secret is explicitly diagnosed without leaking keys',async()=>{
 const response=await handler(undefined,()=>{throw Error('must not call')})(request());
 const data=await response.json();
 assert.equal(data.mode,'faq');
 assert.equal(data.reason,'missing_gemini_key');
});
test('general question and context reach provider and response is decoded',async()=>{
 let body;
 const response=await handler('test-provider-key',async options=>{
  body=JSON.parse(options.body);
  return Response.json({candidates:[{content:{parts:[{text:'{"answer":"Rain forms when water condenses."}'}]}}]});
 })(request('Explain rain',[{role:'user',content:'Answer in English'}]));
 const data=await response.json();
 assert.equal(data.mode,'ai');
 assert.match(data.answer,/Rain/);
 assert.equal(body.contents.at(-2).parts[0].text,'Answer in English');
 assert.match(body.system_instruction.parts[0].text,/general-purpose/);
});
test('known store questions use verified data before contacting the model',async()=>{
 let called=false;
 const response=await handler('test-provider-key',async()=>{
  called=true;
  return Response.json({error:{status:'RESOURCE_EXHAUSTED'}},{status:429});
 })(request('What are the shipping fees?'));
 const data=await response.json();
 assert.equal(called,false);
 assert.equal(data.reason,'verified_store_information');
 assert.equal(data.mode,'faq');
});
test('provider quota failure is diagnosed',async()=>{
 const response=await handler('test-provider-key',async()=>Response.json({error:{status:'RESOURCE_EXHAUSTED'}},{status:429}))(request());
 assert.equal((await response.json()).reason,'provider_rate_or_quota');
});
test('unapproved origins are refused',async()=>{const r=await handler(undefined)(new Request('https://example.test',{method:'POST',headers:{origin:'https://untrusted.test'},body:'{}'}));assert.equal(r.status,403);});
test('payment policy answers use the current storefront translation',()=>{
 const runtime={Deno:{serve(){}}};
 vm.runInNewContext(code,runtime);
 const policies={ar:'الدفع إلكتروني عند الاستلام فقط.',en:'Electronic payment only upon delivery.',he:'תשלום אלקטרוני בעת המסירה בלבד.'};
 const settings=Object.entries(policies).map(([language,paymentPolicyText])=>({key:`site_content_${language}`,value:{paymentPolicyText}}));
 settings.push({key:'payment_policy_he',value:'Former payment policy'});
 assert.equal(runtime.fallbackAnswer('كيف أدفع عند الاستلام؟',[],[],settings,[],[],[],0),policies.ar);
 assert.equal(runtime.fallbackAnswerEnglish('Do you accept cash on delivery?',[],[],[],settings,[],[],[],0),policies.en);
 assert.equal(runtime.fallbackAnswerHebrew('איך מתבצע התשלום במשלוח?',[],[],[],settings,[],[],[],0),policies.he);
});
