const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const shop=fs.readFileSync('index.html','utf8'),admin=fs.readFileSync('admin/index.html','utf8'),elara=fs.readFileSync('elara.js','utf8');
const storefrontText=vm.runInNewContext(shop.slice(shop.indexOf('const TEXT={'),shop.indexOf('const t='))
 +'\nTEXT');
function fn(source,name){
 const start=source.search(new RegExp('^(?:async )?function '+name+'\\(','m'));
 assert.ok(start>=0,name);
 const line=source.slice(start,source.indexOf('\n',start));
 try{new vm.Script('('+line+')');return line;}catch{}
 for(let end=source.indexOf('\n}',start);end>=0;end=source.indexOf('\n}',end+2)){
  const text=source.slice(start,end+2);
  try{new vm.Script('('+text+')');return text;}catch{}
 }
 throw Error('Cannot extract '+name);
}
function context(source,names,extras={}){
 const els={};const $=id=>els[id]??=( {value:'',textContent:'',disabled:false,style:{},classList:{add(){},remove(){},toggle(){}},closest(){return this}} );
 const c=vm.createContext({console,$,els,setTimeout,clearTimeout,window:{},lang:"ar",t:()=>storefrontText.ar,...extras});
 for(const name of names)vm.runInContext(fn(source,name),c);
 return c;
}
test('all inline scripts parse',()=>{for(const source of [shop,admin])for(const m of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new vm.Script(m[1]);});
test('catalogue previews only substitute verified catalogue images',()=>{
 const runtime={URL,window:{}};
 vm.runInNewContext(fs.readFileSync('catalog-previews.js','utf8'),runtime);
 const resolve=runtime.window.EspozaCatalogPreviews.resolve;
 const base='https://espoza-fashion.github.io/espoza-fashion/';
 const source='03431a2b-ed8b-45db-8533-2765b0896f1f.jpeg';
 const raw='https://raw.githubusercontent.com/Espoza-fashion/espoza-fashion/main/'+source;
 assert.equal(resolve(raw,base),base+'images/catalog-previews/'+source.replace('.jpeg','.webp'));
 assert.equal(resolve(source,base),resolve(raw,base));
 for(const url of [raw+'?v=2','https://another.example/'+source,base+'new-photo.jpeg']){
  assert.equal(resolve(url,base),url);
 }
});
test('slide destinations preserve collection routes and reject unsafe URLs',()=>{
 const runtime={URL,window:{}};
 vm.runInNewContext(fs.readFileSync('slider-destination.js','utf8'),runtime);
 const resolve=runtime.window.EspozaSliderDestination.resolve;
 const base='https://espoza-fashion.github.io/espoza-fashion/';
 assert.equal(resolve('winter_sets',base,'he').href,base+'?collection=winter-sets&lang=he');
 assert.equal(resolve('all',base,'ar').collection,'categories');
 assert.equal(resolve('?product=abc',base,'en').href,base+'?product=abc&lang=en');
 assert.equal(resolve('https://example.test/collection',base,'ar').href,'https://example.test/collection');
 for(const link of ['javascript:alert(1)','//example.test','./../admin','data:image/png;base64,a','https://fake@example.test/']){
  assert.equal(resolve(link,base,'en'),null);
 }
});
test('policy topics keep each translated clause and retain additional policies',()=>{
 const translations=vm.runInNewContext(shop.slice(shop.indexOf('const TEXT={'),shop.indexOf('Object.assign(TEXT.ar,{'))+'\nTEXT');
 const c=context(shop,['groupPolicies']);
 const expected={delivery:['03','04'],payment:['08','02'],exchange:['01'],returns:['06'],cancellation:['05'],privacy:['07']};
 for(const locale of ['ar','en','he']){
  const {policyItems,policyTopicTitles}=translations[locale];
  const topics=c.groupPolicies(policyItems,policyTopicTitles);
  const codes=Object.fromEntries(Array.from(topics,topic=>[topic.id,Array.from(topic.entries,entry=>entry.code)]));
  assert.deepEqual(codes,expected);
  assert.equal(topics[1].title,policyTopicTitles.payment);
 }
 const extra=c.groupPolicies([[1,'Exchange','Keep the tags attached'],null,['09','Store pickup','Contact us']],{other:'Other policies'});
 assert.equal(extra[0].id,'exchange');
 assert.equal(extra[1].entries[0].title,'Store pickup');
});
test('recovery accepts a new password with an empty email and preserves success message',async()=>{
 let updated=false,signedOut=false;
 const c=context(shop,['setCustomerAuthMode','submitCustomerAuth'],{renderPhoneOtp(){},customerAuthMode:'recovery',getCustomerSupabase:()=>({auth:{updateUser:async({password})=>{updated=password==='test-password';return {};},signOut:async()=>{signedOut=true;return {};}}})});
 c.$('customerPassword').value='test-password';await c.submitCustomerAuth();
 assert.ok(updated&&signedOut);assert.equal(c.customerAuthMode,'login');assert.match(c.$('customerAuthMsg').textContent,/تم تغيير/);assert.equal(c.$('customerPassword').value,'');
});
test('signup validates email before contacting auth',async()=>{
 const c=context(shop,['submitCustomerAuth'],{customerAuthMode:'signup',getCustomerSupabase:()=>{throw Error('should not call');}});
 c.$('customerEmail').value='invalid';c.$('customerPassword').value='test-password';await c.submitCustomerAuth();assert.match(c.$('customerAuthMsg').textContent,/تحقّقي/);
});
test('signup accepts valid email addresses from different providers without domain allowlists',async()=>{
 const accepted=[];
 const emails=['buyer@example.org','buyer@hotmail.com','customer@icloud.com','client@yahoo.co.uk','team@fashion-company.com'];
 const c=context(shop,['submitCustomerAuth'],{customerAuthMode:'signup',customerRedirectUrl:()=> 'https://espoza-fashion.github.io/espoza-fashion/',getCustomerSupabase:()=>({auth:{signUp:async({email,options})=>{assert.equal(options.data.customer_name,'اسم الزبون');accepted.push(email);return {data:{session:null}};}}})});
 c.$('customerSignupName').value='  اسم الزبون  ';
 for(const email of emails){c.$('customerEmail').value=email;c.$('customerPassword').value='test-password';await c.submitCustomerAuth();assert.match(c.$('customerAuthMsg').textContent,/تم إنشاء الحساب/);}
 assert.deepEqual(accepted,emails);
});
test('signup rejects malformed local-part ending in a dot before contacting auth',async()=>{
 const c=context(shop,['submitCustomerAuth'],{customerAuthMode:'signup',getCustomerSupabase:()=>{throw Error('should not call');}});
 c.$('customerEmail').value='person.@cloud.com';c.$('customerPassword').value='test-password';await c.submitCustomerAuth();assert.match(c.$('customerAuthMsg').textContent,/تحقّقي/);
});
test('email signup requires a name while password login only needs email and password',async()=>{
 let credentials;
 const c=context(shop,['submitCustomerAuth'],{customerAuthMode:'signup',refreshCustomerAccount:async()=>{},getCustomerSupabase:()=>({auth:{signInWithPassword:async data=>{credentials={...data};return {};}}})});
 let focused=false;
 c.$('customerSignupName').value='   ';
 c.$('customerSignupName').focus=()=>{focused=true;};
 c.$('customerEmail').value='buyer@example.org';
 c.$('customerPassword').value='test-password';
 await c.submitCustomerAuth();
 assert.equal(c.$('customerAuthMsg').textContent,storefrontText.ar.profileNameRequired);
 assert.equal(focused,true);
 c.customerAuthMode='login';
 await c.submitCustomerAuth();
 assert.deepEqual(credentials,{email:'buyer@example.org',password:'test-password'});
 assert.equal(c.$('customerAuthMsg').textContent,storefrontText.ar.authLoginSuccess);
});
test('the signup name is used when creating a profile after email confirmation',async()=>{
 for(const [metadata,existing,expected] of [
  [{customer_name:'اسم الزبون'},null,'اسم الزبون'],
  [undefined,null,'buyer'],
  [{customer_name:'اسم الزبون'},{name:'الاسم المعدّل'},'الاسم المعدّل']
 ]){
  const user={id:'buyer-id',email:'buyer@example.org',user_metadata:metadata};
  const c=context(shop,['ensureCustomerProfile'],{getCustomerSupabase:()=>({
   auth:{getSession:async()=>({data:{session:{user}}})},
   from:()=>({
    select:()=>({eq:()=>({maybeSingle:async()=>({data:existing})})}),
    insert:data=>{assert.equal(existing,null);return {select:()=>({single:async()=>({data})})};}
   })
  })});
  assert.equal((await c.ensureCustomerProfile()).name,expected);
 }
});
test('admin authentication is restricted to the configured Gmail and database admin membership',()=>{
 const configured=admin.match(/const ADMIN_EMAIL="([^"@\s]+@gmail\.com)"/);
 assert.ok(configured);
 assert.ok(admin.includes('value="'+configured[1]+'"'));
 assert.match(admin,/signInWithPassword\(\{email:ADMIN_EMAIL,password\}\)/);
 assert.match(admin,/from\("admin_users"\)\.select\("user_id"\)/);
});
test('customer frontend does not restrict valid email domains to a provider allowlist',()=>{
 assert.doesNotMatch(shop,/gmail\.com|hotmail\.com|outlook\.com|icloud\.com|yahoo\.com/);
});
test('resend uses signup confirmation and configured redirect',async()=>{
 let payload;const c=context(shop,['resendCustomerConfirmation'],{getCustomerSupabase:()=>({auth:{resend:async data=>{payload=data;return {};}}}),customerRedirectUrl:()=> 'https://espoza-fashion.github.io/espoza-fashion/'});
 c.$('customerEmail').value=' TEST@EXAMPLE.COM ';await c.resendCustomerConfirmation();assert.equal(payload.type,'signup');assert.equal(payload.email,'test@example.com');assert.ok(payload.options.emailRedirectTo.endsWith('/espoza-fashion/'));assert.equal(c.$('customerResendConfirmation').disabled,false);
});
test('resend failures are reported, not shown as success',async()=>{
 const c=context(shop,['resendCustomerConfirmation'],{getCustomerSupabase:()=>({auth:{resend:async()=>({error:{message:'rate limited'}})}}),customerRedirectUrl:()=>''});
 c.$('customerEmail').value='test@example.com';await c.resendCustomerConfirmation();assert.equal(c.$('customerAuthMsg').textContent,storefrontText.ar.authResendError);assert.equal(c.$('customerResendConfirmation').disabled,false);
});
test('stock zero cannot be purchased; unknown stock remains available',()=>{
 const c=context(shop,['dynamicProductToView'],{STATIC_PRODUCTS:[],PLACEHOLDER:'placeholder',normalizeImage:x=>x});
 assert.equal(c.dynamicProductToView({id:'a',stock:0},0).available,false);assert.equal(c.dynamicProductToView({id:'b',stock:null},0).available,true);assert.equal(c.dynamicProductToView({id:'c',stock:2,active:false},0).available,false);
});
test('successful empty catalog removes stale products',async()=>{
 const c=context(shop,['refreshSupabaseProducts'],{
  loadSupabaseProducts:async()=>[],products:[{id:'old'}],wishlistUserId:null,
  renderHomeProductSections(){},renderProducts(){},renderRecentProducts(){},renderStorePresentation(){},
  renderSharedFavorites(){},openLinkedProduct(){},updateWishlistUI(){}
 });
 await c.refreshSupabaseProducts();
 assert.equal(c.products.length,0);
 assert.equal(c.liveCatalogueLoaded,true);
});
test('failed catalog refresh preserves the last available catalog',async()=>{
 const c=context(shop,['refreshSupabaseProducts'],{console:{warn(){}},loadSupabaseProducts:async()=>{throw Error('offline');},homeOffersLoading:false,products:[{id:'old'}]});await c.refreshSupabaseProducts();assert.equal(c.products[0].id,'old');
});
test('the catalog opens on categories and shows product results only when requested',()=>{
 const c=context(shop,['visibleShopCategories','renderProducts'],{
  currentCategory:'all',lang:'en',liveCatalogueLoaded:true,shopFilterIds:[],fallbackShopCategories:[{slug:'sets'}],
  products:[{category:'sets'}],matchesShopCategory:(product,slug)=>product.category===slug,
  getShopCategories:()=>new Map([['sets','Sets']]),updateCatalogueMetadata(){},renderCustomerCategories(){},renderShopFilters(){},
  getShopCategoryImage:()=> './sets.webp',makeShopCategoryPhoto:src=>({src}),shopPhotoObserver:null,
  shopCatalogueText:{en:{title:'Shop by category',back:'All categories',search:'Search results',searchLabel:'Search products'}},
  filteredProducts:()=>[],t:()=>({piece:'items',noProducts:'Nothing found'}),setupScrollReveal(){}
 });
 c.$('shopSectionHead').dataset={};
 c.$('searchInput').setAttribute=()=>{};
 const cover=c.$('shopCategoryCover');
 cover.dataset={};
 cover.replaceChildren=photo=>{cover.photo=photo;};
 c.renderProducts();
 assert.equal(c.$('categories').hidden,false);
 assert.equal(c.$('productsGrid').hidden,true);
 assert.equal(cover.hidden,true);
 assert.equal(c.$('collectionTitle').textContent,'Shop by category');
 assert.equal(c.$('shopBrowseAll').hidden,false);
 assert.equal(c.$('shopBrowseAll').href,'?collection=all-products&lang=en');

 c.currentCategory='sets';
 c.renderProducts();
 assert.equal(c.$('categories').hidden,true);
 assert.equal(c.$('productsGrid').hidden,false);
 assert.equal(c.$('shopBack').hidden,false);
 assert.equal(cover.hidden,false);
 assert.equal(cover.photo.src,'./sets.webp');
 assert.equal(c.$('collectionTitle').textContent,'Sets');

 c.currentCategory='all';
 c.$('searchInput').value='red';
 c.renderProducts();
 assert.equal(c.$('collectionTitle').textContent,'Search results');
 assert.equal(c.$('productsGrid').hidden,false);
 assert.equal(cover.hidden,true);
});
test('category results include multiple tags, and an offer search stays inside the selected category',()=>{
 const products=[
  {id:'winter',category:'sets',categorySlugs:['winter_sets'],name:'Winter set',offer:true},
  {id:'dress',category:'dresses',name:'Evening dress',offer:true},
  {id:'set',category:'sets',name:'Tailored set',offer:false}
 ];
 const c=context(shop,['normalizeShopCategory','matchesShopCategory','productSearchFields','parseShopSearch','filteredProducts'],{
  shopSearchIndex:new WeakMap(),products,currentCategory:'winter-sets',normalizeName:value=>String(value).trim().toLowerCase()
 });
 const ids=()=>Array.from(c.filteredProducts(),product=>product.id);
 assert.deepEqual(ids(),['winter']);
 c.$('searchInput').value='offers';
 assert.deepEqual(ids(),['winter']);
 c.currentCategory='all';
 assert.deepEqual(ids(),['winter','dress']);
});
function mockDB(failInsert=false){const calls=[];return {calls,from(table){let action,data;const query={update(v){action='update';data=v;calls.push({table,action,data});return this;},insert(v){action='insert';data=v;calls.push({table,action,data});return this;},delete(){action='delete';calls.push({table,action});return this;},eq(){return this;},select(){return this;},single(){return Promise.resolve({data:{id:'id'}});},then(resolve){resolve(action==='insert'&&failInsert?{error:Error('upload relation failed')}:{data:[]});}};return query;}};}
test('unchanged child rows preserve IDs and metadata without writes',async()=>{
 const sb=mockDB(),c=context(admin,['syncProductChildren'],{sb});await c.syncProductChildren('product_images','p','image_url',['old'],[{id:'original',image_url:'old',sort_order:0,alt_text:'keep'}]);assert.equal(sb.calls.length,0);
});
test('child additions happen before explicit removals',async()=>{
 const sb=mockDB(),c=context(admin,['syncProductChildren'],{sb});await c.syncProductChildren('product_sizes','p','size',['44'],[{id:'old',size:'42',sort_order:0}]);assert.deepEqual(sb.calls.map(x=>x.action),['insert','delete']);
});
test('failed child insertion never deletes original records',async()=>{
 const sb=mockDB(true),c=context(admin,['syncProductChildren'],{sb});await assert.rejects(c.syncProductChildren('product_sizes','p','size',['44'],[{id:'old',size:'42',sort_order:0}]));assert.deepEqual(sb.calls.map(x=>x.action),['insert']);
});
test('AI concurrent submissions are ignored',async()=>{
 const c=context(elara,['sendEspozaAssistant'],{elaraText:()=>storefrontText.ar,document:{getElementById:id=>c.$(id)}});c.$('espozaAssistantInput').value='hello';c.$('espozaAssistantSend').disabled=true;await c.sendEspozaAssistant({preventDefault(){}});
});
test('AI offline response avoids network access',async()=>{
 let answer='';const c=context(elara,['sendEspozaAssistant'],{elaraText:()=>storefrontText.ar,navigator:{onLine:false},document:{getElementById:id=>c.$(id)},addEspozaAssistantBubble:(role,text)=>answer=text});c.$('espozaAssistantInput').value='hello';await c.sendEspozaAssistant({preventDefault(){}});assert.equal(answer,storefrontText.ar.assistantOffline);
});
test('AI timeout restores input and releases send button',async()=>{
 let bubble;const c=context(elara,['sendEspozaAssistant'],{elaraText:()=>storefrontText.ar,navigator:{onLine:true},document:{getElementById:id=>c.$(id)},espozaAssistantHistory:[],CUSTOMER_SUPABASE_KEY:'public-test-key',getEspozaTurnstileToken:async()=>'test-security-token',AbortController,setTimeout:()=>1,clearTimeout(){},setElyraTyping:()=>()=>{},addEspozaAssistantBubble:()=>bubble={textContent:''},fetch:async()=>{const e=Error('timeout');e.name='AbortError';throw e;}});c.$('espozaAssistantInput').value='hello';c.$('espozaAssistantInput').focus=()=>{};await c.sendEspozaAssistant({preventDefault(){}});assert.equal(bubble.textContent,storefrontText.ar.assistantTimeout);assert.equal(c.$('espozaAssistantInput').value,'hello');assert.equal(c.$('espozaAssistantSend').disabled,false);assert.equal(c.espozaAssistantHistory.length,0);
});
test('FAQ backend mode is disclosed and completed exchanges enter history',async()=>{
 let bubble;const c=context(elara,['sendEspozaAssistant'],{elaraText:()=>storefrontText.ar,navigator:{onLine:true},document:{getElementById:id=>c.$(id)},espozaAssistantHistory:[],CUSTOMER_SUPABASE_KEY:'public-test-key',getEspozaTurnstileToken:async()=>'test-security-token',AbortController,setElyraTyping:()=>()=>{},addEspozaAssistantBubble:()=>bubble={textContent:''},fetch:async()=>({ok:true,json:async()=>({mode:'faq',answer:'store answer'})})});c.$('espozaAssistantInput').value='hello';c.$('espozaAssistantInput').focus=()=>{};await c.sendEspozaAssistant({preventDefault(){}});assert.match(bubble.textContent,/معلومات المتجر فقط/);assert.equal(c.espozaAssistantHistory.length,2);
});
function checkoutContext(response,storedRequests=new Map()){
 const product={id:'p',name:'Dress',category:'dresses',price:100,product_sizes:[{size:'40'}],product_colors:[]};
 const calls=[],receipts=[];
 const openedWindows=[];
 const db={from(table){
  assert.equal(table,'products');
  return {select(){return this;},in(){return this;},eq:async()=>({data:[product]})};
 },rpc:async(name,args)=>{
  assert.equal(openedWindows.length,0);
  calls.push({name,args});
  return response;
 }};
 const sessionStorage={
  getItem:key=>storedRequests.get(key)??null,
  setItem:(key,value)=>storedRequests.set(key,value),
  removeItem:key=>storedRequests.delete(key)
 };
 const c=context(shop,['getCheckoutRequest','forgetCheckoutRequest','normalizedCheckoutPhone','checkoutPhone','checkoutFlowText','showCheckoutFlowIssue','sendOrder'],{
  checkoutRequestKeys:new Map(),crypto:require('node:crypto').webcrypto,TextEncoder,sessionStorage,
  checkoutAttribution:{first_touch:"direct",last_touch:"direct"},
  accountEpoch:0,couponCheckId:0,cartOwner:null,orderSubmissionPending:false,cart:[{name:'Dress',qty:1,price:100,size:'40'}],cartModelKey:()=> 'p',
  store:{whatsapp:'0000000000',name:'Espoza'},commerceText:()=>({cod:'الدفع عند الاستلام',chooseArea:'اختاري منطقة التوصيل'}),selectedDelivery:()=>({key:'qa-area',name:'Test delivery area',name_ar:'منطقة تجريبية',region:'Test',price:20}),
  cartSubtotal:()=>100,getAutomaticOffer:()=>null,money:x=>String(x),productDisplayName:x=>x.name,lang:'ar',
  ensureCustomerProfile:async()=>null,getCustomerSupabase:()=>db,refreshSupabaseProducts:async()=>{},
  window:{open:(...args)=>openedWindows.push(args)},t:()=>({saved:'saved',waOnly:'wa-only',cod:'الدفع الإلكتروني عند الاستلام فقط'}),
  showOrderReceipt:(...args)=>receipts.push(args),toast(){},saveCart(){},syncCustomerCart:async()=>{},
  updateCartBadge(){},closeModal(){},console:{warn(){}},alert(){},calls,openedWindows,receipts
 });
 c.$('customerName').value='Test customer';
 c.$('customerPhone').value='0591234567';
 c.$('orderCountryCode').value='+970';
 c.$('customerAddress').value='Test address';
 return c;
}
test('checkout failure retains the cart and the request ID for a retry after reload',async()=>{
 const storedRequests=new Map();
 const first=checkoutContext({error:{message:'network disconnected'}},storedRequests);
 await first.sendOrder();
 assert.equal(first.calls.length,1);
 assert.equal(first.calls[0].name,'espoza_checkout_order');
 assert.equal(first.cart.length,1);
 assert.equal(first.orderSubmissionPending,false);
 assert.equal(first.$('sendOrderBtn').disabled,false);
 assert.equal(first.openedWindows.length,0);
 assert.equal(first.receipts.length,0);
 assert.match(first.$("checkoutFlowIssue").textContent,/تعذّر تأكيد الطلب/);
 assert.equal(storedRequests.size,1);

 const retry=checkoutContext({data:{id:'qa-order',tracking_code:'qa-tracking',created_at:'2026-11-28T00:00:00Z'}},storedRequests);
 retry.lang='en';
 retry.checkoutAttribution={first_touch:'instagram',last_touch:'facebook'};
 await retry.sendOrder();
 assert.equal(retry.calls[0].args.p_request_id,first.calls[0].args.p_request_id);
 assert.equal(retry.calls[0].args.p_order.language,first.calls[0].args.p_order.language);
 assert.equal(retry.calls[0].args.p_order.last_touch,first.calls[0].args.p_order.last_touch);
 assert.equal(retry.receipts[0][0],'qa-order');
 assert.equal(retry.receipts[0][3],'qa-tracking');
 assert.equal(retry.cart.length,0);
 assert.equal(storedRequests.size,0);
});
test('checkout rejects a missing delivery area before reserving a request ID',async()=>{
 const requests=new Map();
 const c=checkoutContext({data:'unexpected'},requests);
 c.selectedDelivery=()=>({name:'',price:0});
 await c.sendOrder();
 assert.equal(c.calls.length,0);
 assert.equal(requests.size,0);
 assert.equal(c.cart.length,1);
});
test('saved checkout offers an optional WhatsApp link and allows a separate identical order',async()=>{
 const storedRequests=new Map();
 const c=checkoutContext({data:'qa-order'},storedRequests);
 await c.sendOrder();
 assert.equal(c.calls.length,1);
 assert.equal(c.calls[0].name,'espoza_checkout_order');
 assert.equal(c.calls[0].args.p_order.customer_id,null);
 assert.equal(c.calls[0].args.p_order.phone,'+970591234567');
 assert.equal(c.calls[0].args.p_order.region,'Test');
 assert.equal(c.calls[0].args.p_order.city,undefined);
 assert.equal(c.calls[0].args.p_order.email,null);
 assert.equal(c.calls[0].args.p_order.total,120);
 assert.equal(c.calls[0].args.p_order.payment_status,'cod');
 assert.match(c.receipts[0][2],/^https:\/\/wa\.me\//);
 assert.ok(new URL(c.receipts[0][2]).searchParams.get('text').endsWith(c.commerceText().cod));
 assert.equal(c.receipts[0][0],'qa-order');
 assert.equal(c.cart.length,0);
 assert.equal(c.orderSubmissionPending,false);
 assert.equal(c.$('sendOrderBtn').disabled,false);

 const next=checkoutContext({data:'qa-next-order'},storedRequests);
 next.store.whatsapp="";
 await next.sendOrder();
 assert.equal(next.receipts[0][2], "");
 assert.notEqual(next.calls[0].args.p_request_id,c.calls[0].args.p_request_id);
});
test('editing checkout details after a failure creates a different request ID',async()=>{
 const storedRequests=new Map();
 const first=checkoutContext({error:{message:'invalid address'}},storedRequests);
 await first.sendOrder();
 const edited=checkoutContext({data:'qa-order'},storedRequests);
 edited.$('customerAddress').value='Corrected address';
 await edited.sendOrder();
 assert.notEqual(edited.calls[0].args.p_request_id,first.calls[0].args.p_request_id);
});

test('abandoned cart classification excludes empty, recent and invalid dates',()=>{
 const c=context(admin,['cartIsInactive','cartEstimatedValue']);const now=Date.now();
 assert.equal(c.cartIsInactive({items:[{}],updated_at:new Date(now-3600000).toISOString()},1,now),true);
 assert.equal(c.cartIsInactive({items:[{}],updated_at:new Date(now-1000).toISOString()},1,now),false);
 assert.equal(c.cartIsInactive({items:[],updated_at:new Date(0).toISOString()},1,now),false);
 assert.equal(c.cartIsInactive({items:[{}],updated_at:'bad'},0,now),false);
 assert.equal(c.cartEstimatedValue([{price:100,qty:2},{price:'bad',qty:2}]),200);
});
test('cart writes are serialized and checkout empty snapshot wins',async()=>{
 const writes=[];let release;
 const c=context(shop,['syncCustomerCart'],{accountEpoch:0,customerCartWriteQueue:Promise.resolve(),customerProfile:{user_id:'owner'},cart:[{name:'dress'}],getCustomerSupabase:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'owner'}}}})},from:()=>({upsert:async payload=>{writes.push(payload);if(writes.length===1)await new Promise(r=>release=r);return {};}})})});
 const first=c.syncCustomerCart();await new Promise(r=>setImmediate(r));c.cart=[];const second=c.syncCustomerCart();await new Promise(r=>setImmediate(r));assert.equal(writes.length,1);release();await Promise.all([first,second]);assert.equal(writes.length,2);assert.equal(writes[1].items.length,0);
});
test('queued cart write cannot cross account sign-out',async()=>{
 const c=context(shop,['syncCustomerCart'],{accountEpoch:0,customerCartWriteQueue:Promise.resolve(),customerProfile:{user_id:'old'},cart:[{}],getCustomerSupabase:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'new'}}}})},from:()=>{throw Error('wrong account write');}})});
 await c.syncCustomerCart();
});
test('cart rendering escapes stored customer and item markup',()=>{
 const c=context(admin,['renderCarts','cartIsInactive','cartEstimatedValue','esc','money','fmtDate'],{customerCarts:[{user_id:'u',items:[{name:'<img onerror=alert(1)>',price:20,qty:2}],updated_at:new Date(0).toISOString()}],cartCustomers:[{user_id:'u',name:'<script>bad</script>'}],cartsLoadError:'',cartsLoadedAt:null});
 c.$('cartAgeFilter').value='1';c.renderCarts();assert.ok(!c.$('cartsBody').innerHTML.includes('<script>'));assert.ok(!c.$('cartsBody').innerHTML.includes('<img'));assert.match(c.$('cartsBody').innerHTML,/&lt;img/);
});

test('checkout normalizes both supported country prefixes and rejects other countries',()=>{
 const c=context(shop,['normalizedCheckoutPhone']);
 assert.equal(c.normalizedCheckoutPhone('٠٥٩ ١٢٣٤٥٦٧','+970').phone,'+970591234567');
 assert.equal(c.normalizedCheckoutPhone('050-123-4567','+972').phone,'+972501234567');
 assert.equal(c.normalizedCheckoutPhone('+972 50 123 4567','+970').countryCode,'+972');
 assert.equal(c.normalizedCheckoutPhone('+1 212 555 1234','+970'),null);
});

test('weight guidance handles boundaries and does not extrapolate',()=>{
 const c=context(shop,['suggestedWeightSize']);
 const guide={minimum:50,rows:[{upper:56,size:'38'},{upper:62,size:'40'}]};
 assert.equal(c.suggestedWeightSize(guide,49.5),null);
 assert.equal(c.suggestedWeightSize(guide,50).size,'38');
 assert.equal(c.suggestedWeightSize(guide,56).boundary,true);
 assert.equal(c.suggestedWeightSize(guide,56.1).size,'40');
 assert.equal(c.suggestedWeightSize(guide,62.1),null);
});

test('CSV export keeps potentially executable cell contents as text',()=>{
 const c=context(admin,['orderCsvCell']);
 assert.equal(c.orderCsvCell('=SUM(A1,A2)'),'"\'=SUM(A1,A2)"');
 assert.equal(c.orderCsvCell('+970591234567'),'"\'+970591234567"');
 assert.equal(c.orderCsvCell('اكتب "إسبوزا"'),'"اكتب ""إسبوزا"""');
});

test('restoring cart snapshots merges duplicate variants and keeps the four-piece model limit',()=>{
 const c=context(shop,['cartModelKey','mergeCartSnapshots']);
 const red={name:'Dress',productId:'old',dbId:'uuid',size:'40',color:'Red',qty:2};
 const localRed={...red,productId:'new',qty:3};
 const blue={...red,color:'Blue',qty:2};
 const other={name:'Other',qty:1};
 const merged=Array.from(c.mergeCartSnapshots([red],[localRed,blue,other]));
 assert.deepEqual(merged.map(item=>item.qty),[3,1,1]);
 assert.equal(merged[0].productId,'new');
 assert.equal(red.qty,2);
});

test('storefront retains the five category cards before the live catalog arrives',()=>{
 const slugs=['dresses','sets','offers','winter-sets','winter-dresses'];
 const c=context(shop,['normalizeShopCategory','getShopCategories','visibleShopCategories'],{
   liveCatalogueLoaded:false,adminCategories:null,fallbackShopCategories:slugs.map(slug=>({slug,name_ar:slug}))
 });
 assert.deepEqual(Array.from(c.visibleShopCategories().keys()),slugs);
});

test("two simultaneous checkout clicks save only one order and receipt",async()=>{
 const c=checkoutContext({data:"qa-order"});
 await Promise.all([c.sendOrder(),c.sendOrder()]);
 assert.equal(c.calls.length,1);
 assert.equal(c.receipts.length,1);
 assert.equal(c.cart.length,0);
 assert.equal(c.orderSubmissionPending,false);
});
for(const change of [{price:90},{size:"42"}]){
 test("checkout preserves cart when catalog no longer matches "+Object.keys(change)[0],async()=>{
  const c=checkoutContext({data:"unexpected"});
  Object.assign(c.cart[0],change);
  await c.sendOrder();
  assert.equal(c.calls.length,0);
  assert.equal(c.receipts.length,0);
  assert.equal(c.cart.length,1);
  assert.equal(c.$("sendOrderBtn").disabled,false);
 });
}

test('hero previews share assets across hosts and leave custom slides alone',()=>{
 const runtime={URL,window:{}};
 vm.runInNewContext(fs.readFileSync('catalog-previews.js','utf8'),runtime);
 const {hero}=runtime.window.EspozaCatalogPreviews;
 const base='https://espoza-fashion.pages.dev/';
 const slides=fs.readdirSync('images/hero').filter(file=>!file.endsWith('-960.webp'));
 assert.equal(slides.length,3);
 for(const file of slides){
  const png=file.replace('.webp','.png');
  const pair=hero(png,base);
  assert.deepEqual(pair,hero('https://espoza-fashion.github.io/espoza-fashion/'+png,base));
  assert.equal(pair.original,new URL(png,base).href);
  for(const url of [pair.small,pair.large]){
   const path=new URL(url).pathname.slice(1);
   assert.ok(fs.statSync(path).size<fs.statSync(png).size);
   assert.equal(fs.readFileSync(path).toString('ascii',8,12),'WEBP');
  }
  assert.equal(hero(png+'?v=2',base),null);
  assert.equal(hero('https://another.example/'+png,base),null);
 }
 assert.equal(hero('new-slide.png',base),null);
});

test('size and color reservations use both limits and distinguish the last piece already in the bag',()=>{
 const c=context(shop,['getProductSizeStock','purchaseState','productSizesForCard'],{cart:[]});
 const p={dbId:'s',available:true,sizes:['50'],sizeStockBySize:{50:1},variants:[]};
 assert.equal(c.purchaseState(p,'50','').remaining,1);
 c.cart.push({dbId:'s',size:'50',color:'red',qty:1});
 assert.equal(c.purchaseState(p,'50','').label,'في الحقيبة');
 p.variants=[{size:'50',color:'red',stock:1},{size:'50',color:'blue',stock:2}];
 assert.equal(c.purchaseState(p,'50','blue').remaining,0);
 p.sizeStockBySize['50']=3;
 assert.equal(c.purchaseState(p,'50','red').remaining,0);
 assert.equal(c.purchaseState(p,'50','blue').remaining,2);
 p.sizeStockBySize['50']=0;
 assert.equal(c.purchaseState(p,'50','blue').label,c.t().soldOut);
 assert.equal(c.productSizesForCard(p).length,0);
});
test('loading, failed and confirmed empty delivery lists have distinct messages',async()=>{
 const c=context(shop,['deliveryStatusText','loadDeliveryAreas'],{deliveryState:'loading',deliveryRequest:0,adminDeliveryAreas:null,renderDeliveryOptions(){},renderCommerceInfo(){},renderCartModal(){},console:{warn(){}},commerceText:()=>({unavailable:'empty'})});
 let finish;
 const db={from(){return this},select(){return this},eq(){return this},order(){return new Promise(r=>finish=r)}};
 const task=c.loadDeliveryAreas(db);
 assert.equal(c.deliveryStatusText(),'جاري تحميل خيارات التوصيل');
 finish({error:true});await task;
 assert.match(c.deliveryStatusText(),/تعذّر/);
 const retry=c.loadDeliveryAreas(db);
 finish({data:[]});await retry;
 assert.equal(c.deliveryStatusText(),'empty');
});
test('name plus size search uses live stock across languages and groups color synonyms',()=>{
 const product={available:true,name:'طقم سوريل',name_en:'Sorelle Set',name_he:'חליפת סורל',sizes:['50'],sizeStockBySize:{50:1},colors:['بنفسجي غامق']};
 const c=context(shop,['getProductSizeStock','filterColorKey','parseShopSearch','matchesSelection','productSearchFields','filteredProducts'],{products:[product],shopSearchIndex:new WeakMap(),currentCategory:'all',matchesShopCategory:()=>true,normalizeName:v=>String(v||'').trim().toLowerCase()});
 c.$('shopFilterColor').value='بنفسجي داكن';
 for(const query of ['سوريل 50','سوريل ٥٠','Sorelle 50','סורל 50']){
  c.$('searchInput').value=query;
  product.sizeStockBySize['50']=1;
  assert.equal(c.filteredProducts().length,1);
  product.sizeStockBySize['50']=0;
  assert.equal(c.filteredProducts().length,0);
 }
});

function suggestionFixture(){
 const item=(id,price,category='sets',color='red')=>({
  id,dbId:id,price,category,available:true,sizes:['50','52'],sizeStockBySize:{50:1,52:1},
  colors:[color],images:[{color,url:id+'.webp'}],editorial:{}
 });
 const source=item('source',200);
 const products=[source,item('blue',201,'sets','blue'),item('near',210),item('far',280),item('dress',200,'dresses')];
 const c=context(shop,['getProductSizeStock','purchaseState','filterColorKey','lookSuggestions'],{products,cart:[],PLACEHOLDER:'placeholder'});
 return {source,products,c,ids:()=>Array.from(c.lookSuggestions(source,'50','red').items,x=>x.item.id)};
}
test('similar styles favor the selected color then nearest price and exclude other categories',()=>{
 const {ids}=suggestionFixture();
 assert.deepEqual(ids(),['near','far','blue']);
});
test('curated recommendations keep their order without duplicates or the source item',()=>{
 const {source,c,ids}=suggestionFixture();
 source.editorial.related=['dress','source','missing','blue','dress'];
 assert.equal(c.lookSuggestions(source,'50','red').curated,true);
 assert.deepEqual(ids(),['dress','blue']);
});
test('recommendations honor selected size, available variants, bag and missing photos',()=>{
 const {source,products,c,ids}=suggestionFixture();
 products[1].sizeStockBySize['50']=0;
 products[2].variants=[{size:'52',color:'red',stock:1}];
 c.cart.push({dbId:'far'});
 assert.deepEqual(ids(),[]);
 assert.equal(c.lookSuggestions(source,'52','red').items.length,2);
 products[1].images=[];
 products[2].available=false;
 assert.equal(c.lookSuggestions(source,'52','red').items.length,0);
 assert.equal(c.lookSuggestions(source,'','red').items.length,0);
});

test('wishlist drops compare observed prices once, survive reload and clear on rebound or removal',()=>{
 const {wishlistPriceState:compare}=context(shop,['wishlistPriceState'],{matchesSelection:p=>p.available});
 const item={dbId:'dress',available:true,oldPrice:400};
 const check=(price,state)=>compare([{...item,price}],state);
 const start=check(300,{});
 assert.equal(start.drops.length,0);
 const sale=check(250,start.next);
 assert.equal(sale.drops[0].from,300);
 assert.equal(sale.drops[0].fresh,true);
 const reload=check(250,JSON.parse(JSON.stringify(sale.next)));
 assert.equal(reload.drops[0].fresh,false);
 assert.equal(check(260,reload.next).drops.length,0);
 assert.equal(check(200,compare([],sale.next).next).drops.length,0);
 reload.next.dress.from=null;
 assert.equal(check(250,reload.next).drops.length,0);
 assert.equal(check(230,reload.next).drops[0].from,250);
});
test('wishlist price checks skip missing prices and unavailable stock',()=>{
 const {wishlistPriceState:compare}=context(shop,['wishlistPriceState'],{matchesSelection:p=>p.available});
 for(const [price,available] of [[0,true],[null,true],[NaN,true],[120,false]]){
  const result=compare([{dbId:'a',price,available}],{a:{last:150}});
  assert.equal(result.next.a.last,150);
  assert.equal(result.drops.length,0);
 }
});
test('price notification clicks stay on the storefront and open the selected product',async()=>{
 const events={},opened=[];
 const self={registration:{scope:'https://example.org/shop/'},addEventListener:(type,handler)=>events[type]=handler,clients:{openWindow:url=>opened.push(url)}};
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,URL,importScripts(){}});
 const id='c13133b1-d5a2-4a05-811a-b0af3743b0b4';
 for(const value of [id,'https://other.example/']){
  events.notificationclick({notification:{data:{type:'wishlist-drop',id:value,lang:'he'},close(){}},waitUntil(){}});
 }
 assert.deepEqual(opened,['https://example.org/shop/?lang=he#product='+id]);
});

test('gallery offers localized retry only for a failed visible resource',()=>{
 const c=context(shop,['galleryLabels','galleryFailure'],{currentProduct:{}});
 for(const lang of ['ar','en','he']){
  c.lang=lang;
  const retry=c.$('galleryRetry');
  retry.hidden=true;
  c.galleryFailure({hidden:true,complete:true,naturalWidth:0});
  c.galleryFailure({complete:true,naturalWidth:500});
  c.galleryFailure({id:'detailGalleryVideo',error:null});
  assert.equal(retry.hidden,true);
  const photo={complete:true,naturalWidth:0};
  c.galleryFailure(photo);
  assert.ok(photo.hidden&&!retry.hidden);
  assert.equal(retry.textContent,c.galleryLabels()[1]);
  const video={id:'detailGalleryVideo',error:{code:2}};
  c.galleryFailure(video);
  assert.equal(retry.textContent,c.galleryLabels()[2]);
  assert.ok(video.hidden);
 }
});
test('product gallery exposes selected thumbnails as keyboard controls',()=>{
 const c=context(shop,['galleryLabels','renderProductGallery'],{
  currentProduct:{images:[{url:'first'},{url:'second'}]},currentImageIndex:1,
  document:{},stopProductGalleryVideo(){},productDisplayName:()=>'',esc:s=>s
 });
 c.$('detailThumbs').contains=()=>false;
 c.renderProductGallery();
 const html=c.$('detailThumbs').innerHTML;
 assert.equal(html.match(/<button /g).length,2);
 assert.equal(html.match(/aria-pressed="true"/g).length,1);
 assert.match(html,/aria-label="صورة 2 \/ 2" aria-pressed="true"/);
});
test('closing a zoomed photo restores focus and preserves product scroll lock',()=>{
 const c=context(shop,['closeProductImageViewer'],{document:{body:{style:{}}},currentProduct:{},resetProductViewer(){}});
 let focus=false;
 c.$('detailImage').focus=()=>focus=true;
 c.closeProductImageViewer();
 assert.equal(focus,true);
 assert.equal(c.document.body.style.overflow,'hidden');
});

test('tracking accepts localized code digits without relaxing ID validation',()=>{
 const window={};
 vm.runInNewContext(fs.readFileSync('tracking-shared.js','utf8'),{window});
 const {normalizeCode,validCode}=window.EspozaTracking;
 for(const code of ['ESPOZA ١٢٣٤','espoza-۱۲۳۴',' ESPOZA1234 ']){
  assert.equal(normalizeCode(code),'ESPOZA1234');
  assert.ok(validCode(normalizeCode(code)));
 }
 for(const code of ['ESPOZA٠','1234','ESPOZA 1x2'])assert.ok(!validCode(normalizeCode(code)));
 const uuid='00000000-0000-4000-8000-000000000001';
 assert.ok(validCode(normalizeCode(uuid)));
});
test('editing a tracking query cancels the pending request and clears private results',()=>{
 let aborted=false,cleared=false;
 const c=context(shop,['resetTrackingResult'],{trackingLookup:2,trackingController:{abort(){aborted=true}},setTrackingMessage(){}});
 c.$('trackOrderResult').replaceChildren=()=>cleared=true;
 c.$('trackOrderSubmit').disabled=true;
 c.resetTrackingResult();
 assert.ok(aborted&&cleared);
 assert.equal(c.trackingLookup,3);
 assert.equal(c.$('trackOrderSubmit').disabled,false);
});
test('receipt PDF cross references locate every object across multiple pages',async()=>{
 const c={window:{},Blob};
 vm.runInNewContext(fs.readFileSync('receipt-pdf.js','utf8').replace('window.EspozaReceiptPDF=', 'globalThis.pdf=pdf;window.EspozaReceiptPDF='),c);
 const data=await c.pdf([Uint8Array.of(255,0,123),Uint8Array.of(0,4)]).arrayBuffer();
 const file=Buffer.from(data).toString('latin1');
 assert.match(file,/\/Count 2 /);
 const start=Number(file.match(/startxref\n(\d+)/)[1]);
 assert.equal(file.slice(start,start+4),'xref');
 const rows=file.slice(start).split('\n');
 assert.equal(rows[1],'0 9');
 for(let id=1;id<=8;id++)assert.ok(file.slice(Number(rows[id+2].slice(0,10))).startsWith(id+' 0 obj'));
});

test('measurement headings use the storefront language and retain custom fields',()=>{
 const c=context(shop,['translateSizeChartHeader']);
 for(const [lang,expected] of [['en','Bust'],['he','היקף חזה'],['ar','محيط الصدر']]){
  c.lang=lang;
  assert.equal(c.translateSizeChartHeader('محيط الصدر'),expected);
  assert.equal(c.translateSizeChartHeader('Custom 42'), 'Custom 42');
 }
});
test('admin navigation, order forms and reports have both translations',()=>{
 const labels=vm.runInNewContext(admin.slice(admin.indexOf('const ADMIN_I18N='),admin.indexOf('function translateAdminTree('))+'\nADMIN_I18N',{localStorage:{getItem:()=>null}});
 for(const key of ['إدارة المتجر','سجل الإدارة','رقم الطلب أو الاسم أو الهاتف…','حفظ الكوبون','اسم المنتج بالعربية','تتبع الطلبات','رمز تسجيل تطبيق المصادقة','3 نجوم','دليل المقاسات']){
  const [en,he]=labels[key];
  assert.match(en,/[a-z]/i);
  assert.match(he,/[א-ת]/);
 }
});
test('admin language selection is available before sign-in as well as in the dashboard',()=>{
 for(const id of ['adminLanguageSelect','loginLanguageSelect']){
  const options=admin.split('id="'+id+'"')[1].split('</select>')[0];
  for(const language of ['ar','en','he'])assert.ok(options.includes('value="'+language+'"'));
 }
});

test('a previous checkout response cannot clear a new account bag or display its receipt',async()=>{
 let finish;
 const c=checkoutContext(new Promise(resolve=>finish=resolve));
 const pending=c.sendOrder();
 while(!c.calls.length)await new Promise(resolve=>setImmediate(resolve));
 c.accountEpoch++;
 c.cart=[{name:'Other bag'}];
 finish({data:{id:'previous-order'}});
 await pending;
 assert.equal(c.cart[0].name,'Other bag');
 assert.equal(c.receipts.length,0);
 assert.equal(c.orderSubmissionPending,false);
});
test('switching accounts while loading checkout details cancels submission',async()=>{
 const c=checkoutContext({data:{id:'unused'}});
 c.ensureCustomerProfile=async()=>{c.accountEpoch++;return null;};
 await c.sendOrder();
 assert.equal(c.calls.length,0);
 assert.equal(c.receipts.length,0);
});
test('stale profile save cannot restore the prior account',async()=>{
 let finish;
 const query={update(){return this},eq(){return this},select(){return this},single(){return new Promise(resolve=>finish=resolve)}};
 const c=context(shop,['saveCustomerProfile'],{accountEpoch:1,customerProfile:{id:'a'},getCustomerSupabase:()=>({from:()=>query})});
 c.$('customerProfileName').value='Test';
 const saving=c.saveCustomerProfile();
 c.accountEpoch++;
 c.customerProfile={id:'b'};
 finish({data:{id:'a'}});
 await saving;
 assert.equal(c.customerProfile.id,'b');
});
test('recent history uses separate keys for signed-in accounts and guests',()=>{
 const storage=new Map();
 const c=context(shop,['recentStorageKey','readRecentProducts','rememberProduct'],{
  cartOwner:null,recentProducts:[],renderRecentProducts(){},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
 });
 for(const owner of [null,'user-a','user-b']){
  c.cartOwner=owner;c.recentProducts=c.readRecentProducts();
  assert.equal(c.recentProducts.length,0);
  c.rememberProduct({dbId:owner||'guest-item'});
 }
 c.cartOwner='user-a';
 assert.equal(c.readRecentProducts().join(','),'user-a');
});
test('undo restores the quantity if the same item was added again',()=>{
 const row={productId:1,size:40,color:'red',qty:1};
 const c=context(shop,['undoCartRemoval'],{cart:[{...row}],removedCartItem:row,products:[],cartModelKey:()=>1,cartModelQuantity:()=>1,saveCart(){},updateCartBadge(){},renderCartModal(){}});
 c.undoCartRemoval();
 assert.equal(c.cart[0].qty,2);
 assert.equal(c.removedCartItem,null);
});
test('size suggestions show adjacent sizes only at a shared boundary',()=>{
 const c=context(shop,['suggestedWeightSize']);
 const guide={minimum:50,rows:[{size:'38',upper:56},{size:'40',upper:62}]};
 assert.deepEqual(Array.from(c.suggestedWeightSize(guide,56).sizes),['38','40']);
 assert.equal(c.suggestedWeightSize(guide,62).size,'40');
 assert.equal(c.suggestedWeightSize({...guide,rows:guide.rows.slice().reverse()},55),null);
});
test('Elara uses local weight data and does not mistake size, price or height for weight',()=>{
 const c=context(shop,['suggestedWeightSize','weightResultText','weightGuideText'],{lang:'en',weightSizeGuide:{minimum:50,rows:[{size:'38',upper:56},{size:'40',upper:62}]},elaraFaqEntries:[]});
 for(const name of ['elaraWeight','verifiedElaraReply'])vm.runInContext(fn(elara,name),c);
 for(const q of ['Sorelle 50','under 56','170 cm','סורל 50'])assert.equal(c.elaraWeight(q),null);
 for(const q of ['وزني ٥٦','56 kg','אני שוקלת 56'])assert.match(c.verifiedElaraReply(q).answer,/38.*40/);
 c.weightSizeGuide=null;
 assert.equal(c.verifiedElaraReply('وزني ٥٦').sizing,true);
});
test('Elara cards use only purchasable size and colour combinations, excluding units already in the bag',()=>{
 const item={id:'one',active:true,available:true,name_en:'Sorelle Set',sizes:['50','52'],stock:3,
  colors:['blue','red'],colorsData:[{name:'blue'},{name:'red'}],sizeStockBySize:{50:1,52:2},
  variants:[{size:'50',color:'red',stock:1},{size:'52',color:'blue',stock:2}]};
 const c=context(shop,['purchaseState','getProductSizeStock','parseShopSearch'],{products:[item],cart:[],normalizeName:value=>value.toLowerCase(),liveCatalogueLoaded:true,elaraFaqEntries:[]});
 for(const name of ['elaraWeight','verifiedElaraReply'])vm.runInContext(fn(elara,name),c);
 const [card]=c.verifiedElaraReply('Sorelle 50').cards;
 assert.equal(card.selection.color,'red');
 assert.equal(card.selection.size,'50');
 assert.equal(card.colors.length,1);
 assert.equal(c.verifiedElaraReply('Sorelle 54').cards.length,0);
 assert.equal(c.verifiedElaraReply('under 50'),null);
 c.cart.push({productId:'one',size:'50',color:'red',qty:1});
 assert.equal(c.verifiedElaraReply('Sorelle 50').cards.length,0);
});
