async function resolveIntelligence(q,state,m,config,refresh){
 const {answer,historyReply,norm}=globalThis.EspozaIntelligenceEngine;
 const SiteSearch=globalThis.EspozaIntelligenceSearch;
 const socials=SiteSearch.socialRequest(q,state);
 if(socials){
  const current=await refresh().catch(()=>null);
  return SiteSearch.social(q,state,socials,current?.store_settings);
 }
 const history=historyReply(q,state);
 if(history&&!(config.facts||[]).some(([question])=>norm(question)===norm(q)))return SiteSearch.find(history,q,(await refresh().catch(()=>null)));
 const empty={products:[],product_sizes:[],product_colors:[],product_images:[],product_variant_inventory:[],delivery_areas:[],coupons:[],store_settings:[]};
 const draft=answer(q,m,empty,state,config);
 if(['tracking','guide','ordering'].includes(draft.intent))return SiteSearch.find(draft,q);
 let catalog;
 try{catalog=await refresh()}catch(error){
  // Never reuse stale pricing, inventory, or delivery estimates.
  if(!draft.state.policyId)throw error;
  const warning={ar:'ما قدرت أتأكد من آخر تحديث. هاد ملخّص السياسة المحفوظة.',en:'I couldn’t check for updates. This is the saved policy.',he:'לא ניתן לבדוק עדכונים. זהו נוסח המדיניות השמור.'};
  draft.text=warning[draft.lang]+'\n'+draft.text;
  return SiteSearch.find({...draft,offline:true},q);
 }
 return SiteSearch.find(answer(q,m,catalog,state,config),q,catalog,m.policies);
}
globalThis.resolveEspozaIntelligence=resolveIntelligence;
