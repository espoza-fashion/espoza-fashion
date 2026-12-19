// Consent is independent of ad tracking and defaults to off.
window.ShopInsights=(()=>{
 const setting="espoza_shop_insights_v1",session="espoza_shop_session_v1";
 const seen=new Set();
 const vocabulary={
  dress:"dress dresses فستان فساتين שמלה שמלות",set:"set sets طقم اطقم أطقم סט סטים",
  jacket:"jacket jackets جاكيت جاكيتات ז׳קט",pants:"pants trousers بنطلون بناطيل מכנסיים",
  shirt:"shirt shirts قميص قمصان חולצה חולצות",skirt:"skirt skirts تنورة تنانير חצאית חצאיות",
  black:"black أسود اسود سوداء שחור שחורה",white:"white أبيض ابيض بيضاء לבן לבנה",red:"red أحمر احمر حمراء אדום אדומה",
  blue:"blue أزرق ازرق زرقاء כחול כחולה",green:"green أخضر اخضر خضراء ירוק ירוקה"
 };
 function classify(value){
  const term=value.normalize("NFKC").toLowerCase().trim().replace(/[\u064b-\u065f]/g,"");
  return Object.keys(vocabulary).find(k=>vocabulary[k].split(" ").includes(term))||"other";
 }
 function enabled(){try{return localStorage.getItem(setting)==="yes"}catch{return false}}
 function choose(yes){
  try{
   localStorage.setItem(setting,yes?"yes":"no");
   if(!yes){sessionStorage.removeItem(session);seen.clear()}
   else send("start");
  }catch{}
 }
 async function send(event,label="store"){
  if(!enabled()||!label)return;
  try{
   let sid=sessionStorage.getItem(session);
   if(!sid){sid=crypto.randomUUID();sessionStorage.setItem(session,sid)}
   const key=[sid,event,label].join(":");
   if(seen.has(key))return;
   seen.add(key);
   try{
    const {error}=await getCustomerSupabase().rpc("espoza_shop_signal",{sid,event,label,consent:true});
    if(error)seen.delete(key);
   }catch{seen.delete(key)}
  }catch{}
 }
 window.addEventListener("storage",e=>{
  if(e.key===setting&&!enabled()){seen.clear();sessionStorage.removeItem(session)}
 });
 document.addEventListener("DOMContentLoaded",()=>{
  const search=document.getElementById("searchInput");
  search.addEventListener("keydown",e=>{
   if(!enabled()||e.key!=="Enter"||e.isComposing||!search.value.trim()||!liveCatalogueLoaded)return;
   const label=classify(search.value);
   send("search",label);
   if(!filteredProducts().length)send("empty",label);
  });
  document.addEventListener("click",e=>{
   if(!enabled()||!e.isTrusted||e.target.closest("input,textarea,select,form,[contenteditable]"))return;
   const zones={productsGrid:"catalog",shopFilters:"filters",categories:"categories",productModal:"gallery"};
   const zone=e.target.closest("#productsGrid,#shopFilters,#categories,#productModal");
   if(zone)send("zone",zones[zone.id]);
  });
  send("start");
 });
 return {classify,enabled,choose,send};
})();
