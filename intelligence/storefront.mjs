import './policies.js';
import './engine.js';
import './source.js';
import './site-search.js';
import './resolve.js';

const {blocked, norm} = globalThis.EspozaIntelligenceEngine;
let modelRequest;
let catalogRequest;
let loadedAt = 0;

function getModel(){
 if(!modelRequest){
  modelRequest=fetch(new URL('model.json',import.meta.url),{cache:'no-cache',signal:AbortSignal.timeout(8000)})
   .then(response=>{
    if(!response.ok)throw Error('Model unavailable');
    return response.json();
   }).catch(error=>{modelRequest=null;throw error;});
 }
 return modelRequest;
}

function refresh(){
 if(!catalogRequest||Date.now()-loadedAt>=60000){
  loadedAt=Date.now();
  catalogRequest=globalThis.EspozaIntelligenceSnapshot().catch(error=>{
   catalogRequest=null;
   throw error;
  });
 }
 return catalogRequest;
}

export async function reply(message,state){
 const model=await getModel();
 return globalThis.resolveEspozaIntelligence(message,state,model,model.approved||{},refresh);
}

export function mayUseProvider(message,result,state){
 const q=norm(message);
 if(blocked.test(q))return false;
 // A no-match on a verified search is itself an answer. Preserve budget and stock constraints.
 if(result&&!result.offline&&!result.unanswered&&result.intent!=='outside')return false;
 return result?.unanswered||result?.offline||state?.filters||
  /اسبوزا|اسپوزا|المحل|المتجر|الموقع|طلب|قطعه|فستان|طقم|لبس|تغليف|espoza|store|shop|order|dress|outfit|gift wrap|חנות|אתר|הזמנה|שמלה|פריט|מתנה/.test(q);
}
