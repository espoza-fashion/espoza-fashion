const $=q=>document.querySelector(q),d=$('dialog'),langs=['ar','en','he']
let state=JSON.parse(localStorage.espozaFive||'{"bag":[],"orders":[],"l":0}'),l=state.l
let slide=0,k=0,sz='',sort=0,id=0,c=0,s='',pic=0
const save=()=>localStorage.espozaFive=JSON.stringify(state)
const t=a=>a.split('|')[l],money=n=>'₪'+n
const btn=(a,label,on=false)=>`<button data-a="${a}" class="${on?'active':''}">${label}</button>`
const select=(a,labels,v)=>`<select aria-label="${labels[0]}" id="${a}">${labels.map((x,i)=>`<option value="${i}" ${i==v?'selected':''}>${x}</option>`).join('')}</select>`
const icon=(path,label)=>`<svg viewBox="0 0 24 24"><title>${label}</title><path d="${path}"/></svg>`
const bag=()=>t('حقيبة التسوق|Shopping bag|סל קניות'),account=()=>t('حسابي|My account|החשבון שלי'),demo=()=>t('الأسعار والمقاسات تجريبية · لا دفع ولا طلبات حقيقية|Sample prices and sizes · No real payments or orders|מחירים ומידות לדוגמה · ללא תשלום או הזמנות אמיתיות')
const cats=()=>[t('الكل|All|הכל'),...shades.map(v=>v[l])]
const size=()=>t('المقاس|Size|מידה'),sizes=[...new Set(items.flatMap(x=>x.s))].sort()
const heroIds=[0,1,2,3,4]
function render(){
 document.documentElement.lang=langs[l]
 document.documentElement.dir=l==1?'ltr':'rtl'
 $('header').innerHTML=`<aside>${demo()}</aside><nav><div class="links">${btn('menu',icon('M2 6H22M2 12H22M2 18H18',t('القائمة|Menu|תפריט')))}${btn('cat0',t('المجموعة|Collection|קולקציה'))}${btn('user',t('طلباتي|Orders|הזמנות'))}${select('lang',['AR','EN','HE'],l)}</div><button class="logo" data-a="home" dir="ltr">ESPOZA<small>FASHION</small></button><div>${btn('user',icon('M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 22a9 8 0 0 1 18 0',account()))}${btn('bag',icon('M4 7H20L21 22H3ZM8 10V6a4 4 0 0 1 8 0V10',bag())+' '+state.bag.reduce((n,b)=>n+b.q,0))}</div></nav>`
 const x=items[heroIds[slide]]
 $('main').innerHTML=`<article><div class="copy" dir="${document.documentElement.dir}"><em>ESPOZA  /  0${slide+1}</em><h1>${t('فنّ <i>التفصيل</i>|The <i>Tailoring Edit</i>|אמנות <i>החייטות</i>')}</h1><div>${x.n[l]} · ${x.c[0][l]}</div>${btn('open'+heroIds[slide],t('اكتشفي الإطلالة|Shop the look|לצפייה בדגם'))}<div class="controls">${btn('prev','←')} 0${slide+1} ── 05 ${btn('next','→')}</div></div><figure data-a="open${heroIds[slide]}"><img fetchpriority="high" src="${x.a[0]}" alt="${x.n[l]}"></figure></article><section><h2>${t('مختارات إسبوزا|The Espoza Selection|הבחירה של אספוזה')}</h2><div>${select('cat',cats(),k)}${select('size',[size(),...sizes],sizes.indexOf(sz)+1)}${select('sort',[t('ترتيب|Sort|מיון'),'₪ ↑','₪ ↓'],sort)}</div></section><div class="grid"></div><footer>© ESPOZA FASHION ${btn('user',t('تتبّع الطلبات|Track orders|מעקב הזמנות'))}</footer>`
 $('.copy>button').className='primary'
 let ids=[0,1,2,3,4].filter(i=>(!k||items[i].k==k)&&(!sz||items[i].s.includes(sz)))
 if(sort)ids.sort((a,b)=>(items[a].p-items[b].p)*(sort==1?1:-1))
 $('.grid').innerHTML=ids.map(i=>`<button class="card" data-a="open${i}"><div><img loading="lazy" src="${items[i].a[0]}" alt=""></div>${items[i].n[l]}<span>${money(items[i].p)}</span></button>`).join('')||btn('cat0',t('لا نتائج · عرض الكل|No matches · Reset|אין תוצאות · איפוס'))
}
const primary=(a,v)=>`<button class="primary" data-a="${a}">${v}</button>`
function show(title,body){
 d.innerHTML=`<div class="row"><h2>${title}</h2>${btn('close','✕')}</div>${body}`
 if(!d.open)d.showModal()
 d.scrollTop=0
}
function detail(){
 let x=items[id]
 show(x.n[l],`<img src="${x.a[pic]}" alt="${x.n[l]}">${x.a.length>x.c.length?btn('photo','←  '+(pic+1)+' / '+x.a.length+'  →'):''}<h2>${money(x.p)}</h2>${t('اختاري الإطلالة حسب اللون|Choose look by colour|בחרו דגם לפי צבע')}<div class="choice">${shades.map((v,i)=>btn('color'+i,v[l],i==id)).join('')}</div>${size()}<div class="choice">${x.s.map(v=>btn('pick'+v,v,s==v)).join('')}</div>${primary('add',t('أضيفي للحقيبة|Add to bag|הוספה לסל'))}<div role="alert"></div>`)
}
const total=rows=>money(rows.reduce((n,b)=>n+items[b.id].p*b.q,0))
function lines(rows,edit){
 return rows.map((b,i)=>`<div class="row line"><img src="${items[b.id].a[b.c]}" alt=""><div>${items[b.id].n[l]}<br>${items[b.id].c[b.c][l]} · ${b.s}<br>${edit?btn('minus'+i,'−')+b.q+btn('plus'+i,'+')+btn('remove'+i,t('حذف|Remove|הסרה')):'× '+b.q}</div>${money(items[b.id].p*b.q)}</div>`).join('')+'<h2>'+t('المجموع|Total|סה״כ')+' '+total(rows)+'</h2>'
}
function cart(){show(bag(),state.bag.length?lines(state.bag,true)+primary('checkout',t('إتمام تجريبي|Demo checkout|הזמנה לדוגמה')):btn('cat0',t('الحقيبة فارغة · تسوّقي الآن|Empty bag · Shop now|הסל ריק · לחנות')))}
function user(){
 show(account(),state.login?'ESPOZA · '+t('حساب تجريبي|Demo member|חשבון לדוגמה')+btn('logout',t('خروج|Sign out|יציאה')):primary('login',t('دخول بحساب تجريبي|Sign in as demo member|כניסה לחשבון לדוגמה')))
 d.innerHTML+='<h2>'+t('طلباتي التجريبية|Demo orders|הזמנות לדוגמה')+'</h2>'+(state.orders.map((o,i)=>btn('track'+i,'#E'+o.num+' · '+total(o.rows))).join('<br>')||'—')
}
function track(i){
 let o=state.orders[i]
 show('#E'+o.num, demo()+'<h2>'+t(['تم التأكيد|Confirmed|אושרה','في الطريق|In transit|בדרך','تم التوصيل|Delivered|נמסרה'][o.step])+'</h2>'+lines(o.rows,false)+(o.step<2?primary('advance'+i,t('محاكاة المرحلة التالية|Simulate next stage|הדמיית השלב הבא')):'')+btn('user',account()))
}
document.onchange=e=>{
 let v=+e.target.value
 switch(e.target.id){case 'lang':state.l=l=v;save();break;case 'size':sz=sizes[v-1]||'';break;case 'sort':sort=v;break;case 'cat':k=v;break;default:return}
 render()
}
document.onclick=e=>{
 const a=e.target.closest('[data-a]')?.dataset.a
 if(!a)return
 let [,act,num]=a.match(/^([a-z]+)(\d*)$/),i=+num,b=state.bag
 switch(act){
 case 'close':return d.close()
 case 'menu':return show('Espoza',cats().map((v,j)=>btn('cat'+j,v)).join('<hr>')+'<hr>'+btn('user',account()))
 case 'home':case 'cat':d.close();sz='';sort=0;k=i;render();return $(act=='home'?'header':'section').scrollIntoView()
 case 'next':case 'prev':slide=(slide+(act=='next'?1:4))%5;return render()
 case 'open':id=i;c=pic=0;s=sz;return detail()
 case 'photo':pic=(pic+1)%items[id].a.length;return detail()
 case 'color':id=i;pic=c=0;return detail()
 case 'pick':s=num;d.querySelector('[role=alert]').textContent='';d.querySelectorAll('[data-a^=pick]').forEach(el=>el.classList.toggle('active',el.dataset.a==a));return
 case 'add':
 if(!s){d.querySelector('[role=alert]').textContent=t('اختاري المقاس|Choose a size|נא לבחור מידה');return}
 let r=b.find(x=>x.id==id&&x.s==s&&x.c==c)
 if(r)r.q++;else b.push({id,c,s,q:1});break
 case 'plus':b[i].q++;break
 case 'minus':if(--b[i].q==0)b.splice(i,1);break
 case 'remove':b.splice(i,1);break
 case 'checkout':return show(t('مراجعة الطلب|Review order|סיכום הזמנה'),lines(b,false)+demo()+'<p>'+t('توصيل تجريبي مجاني|Free simulated delivery|משלוח מדומה חינם')+'</p>'+primary('confirm',t('تأكيد المحاكاة|Confirm simulation|אישור הדמיה'))+btn('bag',bag()))
 case 'confirm':state.orders.unshift({num:1001+state.orders.length,step:0,rows:b});state.bag=[];save();render();return track(0)
 case 'login':case 'logout':state.login=act=='login';save();return user()
 case 'user':return user()
 case 'advance':state.orders[i].step++;save();return track(i)
 case 'track':return track(i)
 case 'bag':return cart()
 }
 save();render();cart()
}
choosePhotos()
let touch
document.addEventListener('touchstart',e=>{
 touch=e.target.closest('figure')?e.touches[0]:null
},{passive:true})
document.addEventListener('touchend',e=>{
 if(!touch)return
 const end=e.changedTouches[0],dx=end.clientX-touch.clientX,dy=end.clientY-touch.clientY
 touch=null
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){
  slide=(slide+(dx<0?1:4))%5
  render()
 }
},{passive:true})
