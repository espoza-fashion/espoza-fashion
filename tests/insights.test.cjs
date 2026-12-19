const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
test('opt-in only, no unsubmitted text, classification without free text',async()=>{
 const sent=[],handlers={},items=new Map();
 const storage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)};
 const search={value:'123@example.invalid',addEventListener:(k,fn)=>handlers[k]=fn};
 const window={addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('shop-insights.js','utf8'),{window,localStorage:storage,sessionStorage:storage,
  crypto,document:{addEventListener:(k,fn)=>handlers[k]=fn,getElementById:()=>search},
  getCustomerSupabase:()=>({rpc:async(_,args)=>{sent.push(args);return {}}}),liveCatalogueLoaded:true,filteredProducts:()=>[]});
 handlers.DOMContentLoaded();
 handlers.keydown({key:'Enter'});assert.equal(sent.length,0);
 const api=window.ShopInsights;
 api.choose(true);
 handlers.keydown({key:'a'});assert.equal(sent.length,1);
 handlers.keydown({key:'Enter'});assert.equal(sent.length,3);
 assert(!JSON.stringify(sent).includes('@'));
 for(const word of ['فساتين','Dresses','שמלה'])assert.equal(api.classify(word),'dress');
 api.choose(false);await api.send('cart','abc');assert.equal(sent.length,3);
});
