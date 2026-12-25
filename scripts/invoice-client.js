import QRCode from "qrcode"
import {jsPDF} from "jspdf"
import {toCanvas} from "html-to-image"
const $=q=>document.querySelector(q), esc=x=>String(x??'—').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const texts=[
'العربية|فاتورة طلب إلكترونية|رقم الفاتورة|تاريخ الطلب|حالة الطلب|تم اعتماد الطلب|معلومات العميلة|اسم العميلة|رقم الهاتف|منطقة التوصيل|المدينة|العنوان|طريقة الدفع|الدفع عند الاستلام|تفاصيل المنتجات|المنتج|المقاس|اللون|الكمية|السعر|ملخص الفاتورة|المجموع الفرعي|رسوم التوصيل|الخصم|الإجمالي المستحق|تتبّعي طلبكِ|رمز تتبع الطلب|نسخ رمز التتبع|تم نسخ الرمز|سياسة الاستبدال|الاستبدال خلال 24 ساعة من الاستلام، ولا يتوفر الإرجاع. يرجى فحص الطلب عند الاستلام.|شكراً لكِ لاختياركِ لنا|نسعد دائماً بثقتكِ ونتمنى لكِ تجربة تسوق مميزة معنا.|خدمة العملاء والواتساب|طباعة الفاتورة|تحميل PDF|مشاركة|إعادة الحركة|الصوت|معاينة تجريبية|تجربة منتجين وخصم|منتج واحد|جارٍ إعداد الفاتورة…|تعذّر إنشاء الملف|تم تنزيل الملف للمشاركة|انسخي الرمز المحدد|تفعيل الصوت وإعادة الحركة|كتم الصوت',
'English|Order invoice|Invoice no.|Order date|Status|Approved|Customer details|Name|Phone|Delivery zone|City|Address|Payment|Cash on delivery|Order details|Product|Size|Color|Qty|Price|Summary|Subtotal|Delivery|Discount|Total due|Track your order|Tracking code|Copy tracking code|Code copied|Exchange policy|Exchanges within 24 hours of receipt. No returns. Please inspect your order on delivery.|Thank you for choosing Espoza|We appreciate your trust and hope you enjoy shopping with us.|Customer service & WhatsApp|Print invoice|Save PDF|Share|Replay|Sound|Demo preview|Two items & discount|One item|Preparing invoice…|Unable to create file|Downloaded for sharing|Copy the selected code|Enable sound and replay|Mute',
'עברית|חשבונית הזמנה|מספר חשבונית|תאריך הזמנה|מצב ההזמנה|ההזמנה אושרה|פרטי הלקוחה|שם|טלפון|אזור משלוח|עיר|כתובת|תשלום|מזומן במסירה|פרטי המוצרים|מוצר|מידה|צבע|כמות|מחיר|סיכום החשבונית|סכום ביניים|משלוח|הנחה|סה״כ לתשלום|מעקב אחר ההזמנה|קוד מעקב|העתקת קוד המעקב|הקוד הועתק|מדיניות החלפה|החלפה תוך 24 שעות מהקבלה. אין החזרות. אנא בדקי את ההזמנה בעת קבלתה.|תודה שבחרת בנו|אנו מודים לך על האמון ומאחלים לך חוויית קנייה מהנה.|שירות לקוחות ווואטסאפ|הדפסת חשבונית|הורדת PDF|שיתוף|הפעלה חוזרת|צליל|תצוגת הדגמה|שני פריטים והנחה|פריט אחד|החשבונית בהכנה…|יצירת הקובץ נכשלה|הקובץ הורד לשיתוף|העתיקי את הקוד המסומן|הפעלת צליל והנפשה|השתקה'
].map(s=>s.split('|'))
const langs=['ar','en','he'], site='https://espoza-fashion.pages.dev'
let lang=0,t,region=0,multi=false,sound=true,notice,current,version=0
const local=a=>Array.isArray(a)?a[lang]??a[0]:a
const word='<div class="word">ESPOZA<small>FASHION BRAND</small></div>'
function message(str){clearTimeout(notice);$('output').textContent=str;$('output').style.display='block';notice=setTimeout(()=>$('output').style.display='none',2500)}
const money=v=>'<bdi dir="ltr">₪'+Number(v).toFixed(2)+'</bdi>'
const select=(id,a,i,icon)=>'<label>'+ICONS[icon]+esc(a[i])+ICONS['chevron-down']+'<select aria-label="'+esc(a[i])+'" id="'+id+'">'+a.map((x,j)=>'<option '+(i===j?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'
function render(){
 const generation=++version
 const o=current=data, l=langs[lang],code=o.tracking_code
 t=texts[lang].slice()
 const pending=o.kind==="pending"
 if(o.kind){
  t[1]=local(pending?["فاتورة طلب مبدئية","Provisional invoice","חשבונית הזמנה זמנית"]:["إيصال الطلب","Order receipt","אישור הזמנה"])
  t[2]=local(["مرجع الطلب","Order reference","מזהה הזמנה"])
  t[5]=local(o.statusLabels)
  t[34]=local(["طباعة","Print","הדפסה"])
 }
 const note=o.guest?local(["استلمنا طلبكِ. احفظي نسخة الفاتورة المبدئية ورمز التتبّع قبل إغلاق النافذة.","Order received. Save your provisional invoice and tracking code before closing.","ההזמנה התקבלה. שמרי את החשבונית הזמנית ואת קוד המעקב לפני הסגירה."]):local(["استلمنا طلبكِ. تتوفر الفاتورة النهائية في «طلباتي» بعد اعتماد الطلب.","Order received. Your final invoice will be available in My Orders after approval.","הזמנתך התקבלה. החשבונית הסופית תהיה זמינה בהזמנות שלי לאחר אישור ההזמנה."])
 document.documentElement.lang=l
 document.documentElement.dir=lang===1?'ltr':'rtl'
 document.title='Espoza | '+t[1]
 $('header').innerHTML=word+'<div class="actions">'+select('lang',texts.map(a=>a[0]),lang,'globe')+'<button id="sound"></button></div>'
 setSound()
 $('#lang').onchange=e=>{lang=e.target.selectedIndex;render()}
 $('#sound').onclick=()=>{sound=!sound;setSound();if(sound)play();else chime.pause()}
 const title=(index,icon)=>'<h2>'+ICONS[icon]+t[index]+'</h2>'
 const url=site+'/track/?lang='+l+'#code='+encodeURIComponent(code)
 const fields=[o.customer_name,o.phone,o.region,o.city,o.address,o.payment_status==='paid'?['مدفوع','Paid','שולם']:t[13]]
 $('article').innerHTML=`
 <div class="logo"><img alt="" src="e.svg">${word}</div>
 <h1>${t[1]}</h1><div class="sub">${lang===1?'ESPOZA FASHION BRAND':pending?'PROVISIONAL INVOICE':o.kind?'ORDER RECEIPT':'ORDER INVOICE'}</div>
 <div class="meta"><div><span>${t[2]}</span><b dir="ltr">${esc(o.number)}</b></div><div><span>${t[3]}</span><b dir="ltr">${esc(o.date)}</b></div><div><span>${t[4]}</span><div class="status">${ICONS['circle-check']}${t[5]}</div></div></div>
 ${pending?'<p class="pending-note">'+note+'</p>':''}
 <section>${title(6,'user-round')}<div class="fields">${fields.map((v,i)=>'<div class="field"><span>'+t[i+7]+'</span><div dir="'+(i===1?'ltr':'auto')+'">'+esc(local(v))+'</div></div>').join('')}</div></section>
 <section class="products">${title(14,'shopping-bag')}<div class="row titles">${t.slice(15,20).map(x=>'<div>'+x+'</div>').join('')}</div>
 ${o.items.map(x=>`<div class="row"><div class="flex">${x.image?'<img src="'+esc(x.image)+'" alt="">':''}<div>${esc(local(x.name))}<small dir="ltr">${x.sku?'SKU: '+esc(x.sku):''}</small></div></div><div>${esc(x.size)}</div><div>${esc(local(x.color))}</div><div>${esc(x.qty)}</div>${money(x.price)}</div>`).join('')}</section>
 <section class="summary">${title(20,'receipt-text')}<div><span>${t[21]}</span>${money(o.subtotal)}</div><div><span>${t[22]} — ${esc(local(o.region))}</span>${money(o.delivery_fee)}</div><div><span>${t[23]}</span>${money(o.discount)}</div><div class="total">${t[24]}${money(o.total)}</div></section>
 <section class="track flex"><div><h2>${t[25]}</h2><span>${t[26]}</span><strong dir="ltr">${esc(code)}</strong><button id="copy">${ICONS.copy}${t[27]}</button></div><a href="${url}" rel="noreferrer" target="_blank"><img alt="QR" id="qr"></a></section>
 <section class="policy"><h3>${t[29]}</h3>${t[30]}</section>
 <footer><h3>${t[31]}</h3><p>${t[32]}</p>${lang===1?'':'<div dir="ltr">Thank you for choosing Espoza</div>'}<em>With Love, Espoza</em>
 ${t[33]} <a href="https://wa.me/972595461861"><bdi dir="ltr">+972 59-546-1861</bdi></a>
 <address dir="ltr"><a href="https://instagram.com/espoza_fashion">Instagram: @espoza_fashion</a> · <a href="${site}">${site}</a></address><small dir="ltr">© 2026 Espoza Fashion Brand</small></footer>`
 document.querySelectorAll(".row img").forEach(img=>img.addEventListener("error",()=>{img.src="e.svg"},{once:true}))
 QRCode.toDataURL(url,{width:400,margin:4,errorCorrectionLevel:'M',color:{dark:'#351421'}}).then(src=>{if(generation===version)$('#qr').src=src})
 $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(code);message(t[28])}catch{getSelection().selectAllChildren($('.track strong'));message(document.execCommand('copy')?t[28]:t[45])}}
 $('nav').innerHTML=['printer','download','share-2','rotate-ccw'].map((icon,i)=>'<button>'+ICONS[icon]+t[34+i]+'</button>').join('')
 document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=[()=>window.print(),()=>save(false),()=>save(true),()=>play()][i])

}
function setSound(){let b=$('#sound');b.title=t[sound?47:46];b.setAttribute('aria-label',b.title);b.innerHTML=ICONS[sound?'volume-2':'volume-x']}
const chime = new Audio('receipt.wav?v=chime1')
chime.preload = 'auto'
function playChime(){
 chime.pause()
 chime.currentTime = 0
 chime.play().catch(()=>{})
}
function play(auto=false){
 if(!auto){scrollTo(0,0);if(sound)playChime()}
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const paper=$('.feed')
 paper.getAnimations().forEach(x=>x.cancel())
 paper.classList.remove("torn")
 paper.animate([{transform:'translateY(0)'},{offset:.8,transform:'translateY(0)'},{offset:.92,transform:'translateY(24px) rotate(-.6deg)'},{transform:'translateY(18px)'}],{duration:2130,fill:'forwards'}).onfinish=()=>paper.classList.add('torn')
 const a=$('article');a.getAnimations().forEach(x=>x.cancel())
 a.animate([{transform:'translateY(-100%)'},{offset:.81,transform:'translateY(0)'},{offset:.87,transform:'translateY(-4px) rotate(.2deg)'},{offset:.94,transform:'translateY(10px) rotate(-.38deg)'},{transform:'none'}],{duration:2130,easing:'ease-out'})
}
let busy=false
async function save(share){
 if(busy)return
 busy=true;message(t[42])
 const frame=document.createElement('iframe')
 frame.style='position:fixed;left:-3000px;top:0;width:850px;height:1050px;border:0'
 document.body.append(frame)
 try{
 const fileName=(current.kind?current.kind+'-':'')+current.number+'.pdf',d=frame.contentDocument
 d.documentElement.dir=document.documentElement.dir
 const css=Array.from(document.styleSheets[0].cssRules).map(r=>r.cssText).join('\n').replaceAll('@media print','@media all')
 d.head.innerHTML='<style>'+css+' article{width:850px} body{min-height:0;zoom:1}</style>'
 const el=d.body.appendChild($('article').cloneNode(true))
 await Promise.all([...el.querySelectorAll('img')].map(i=>i.decode()))
 el.offsetHeight;await d.fonts.ready
 const canvas=await toCanvas(el,{pixelRatio:2,backgroundColor:'#fff',skipAutoScale:true})
 const pdf=new jsPDF({format:'a4',compress:true})
 // Preserve legibility on large orders, but fit a short invoice on one A4 page.
 const scale=canvas.height/canvas.width<=1.78?Math.min(190/canvas.width,275/canvas.height):190/canvas.width
 const left=(210-canvas.width*scale)/2
 const link=el.querySelector(".track a"),qr=link.getBoundingClientRect()
 const bounds=[...el.querySelectorAll('section:not(.products),.products .row,footer')].map(x=>[x.offsetTop*2,(x.offsetTop+x.offsetHeight)*2])
 for(let y=0;y<canvas.height;){
 let end=Math.min(canvas.height,y+Math.floor(276/scale))
 for(const [a,b] of bounds)if(a>y&&a<end&&b>end)end=a
 const page=document.createElement('canvas');page.width=canvas.width;page.height=end-y
 page.getContext('2d').drawImage(canvas,0,-y)
 if(y)pdf.addPage()
 pdf.addImage(page.toDataURL('image/jpeg',.97),'JPEG',left,10,canvas.width*scale,page.height*scale)
 if(qr.top*2>=y&&qr.bottom*2<=end)pdf.link(left+qr.left*2*scale,10+(qr.top*2-y)*scale,qr.width*2*scale,qr.height*2*scale,{url:link.href})
 y=end
 }
 const files=[new File([pdf.output('blob')],fileName,{type:'application/pdf'})]
 $('output').style.display='none'
 if(share&&navigator.canShare?.({files})){try{await navigator.share({files});return}catch(e){if(e.name==='AbortError')return}}
 pdf.save(fileName);if(share)message(t[44])
 }catch(e){console.error(e);message(t[43])}finally{frame.remove();busy=false}
}
let areas,data
function productImage(path){
 if(!path)return 'e.svg'
 try{
  const url=new URL(path,location.origin+'/')
  if(url.origin===location.origin&&/\.(png|webp|jpeg|jpg|avif)$/i.test(url.pathname))return url.href
  if(url.origin==='https://opqbcfxqtmyebxsafeea.supabase.co'&&url.pathname.startsWith('/storage/v1/object/public/'))return url.href
 }catch{}
 return 'e.svg'
}
const embedded=window.parent!==window
const host=embedded?window.parent:window.opener
function receive(e){
 if(!host||e.source!==host||e.origin!==location.origin||!e.data?.invoice)return
 window.removeEventListener('message',receive)
 if(!embedded)window.opener=null
 data=e.data.invoice
 lang=Math.max(0,langs.indexOf(e.data.language))
 data.items=data.items.map(x=>{
 const name=x.name||x.product_name,color=x.color||x.selected_color
 return {...x,name:[name,x.name_en||name,x.name_he||name],color:[color,x.color_en||color,x.color_he||color],size:x.size||x.selected_size,qty:x.qty??x.quantity??1,image:productImage(x.image)}
 })
 render()
 if(embedded)host.postMessage("invoice-visible",location.origin)
 document.fonts.ready.then(()=>play(true))
}
window.addEventListener('message',receive)
host?.postMessage('invoice-ready',location.origin)
