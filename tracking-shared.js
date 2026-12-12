(() => {
"use strict";
function trackingText(language){
 const translations={
  ar:{title:"تتبّعي طلبك",code:"رمز التتبّع",label:"رمز التتبّع أو رقم الطلب",hint:"بتلاقي الرمز أو الرقم على إيصال طلبك.",find:"عرض الحالة",close:"إغلاق",loading:"جارٍ البحث عن الطلب…",missing:"لم نجد طلبًا بهذا الرمز. راجعي الإيصال وحاولي مرة ثانية.",invalid:"أدخلي الرمز كاملًا كما يظهر في الإيصال.",error:"تعذّر تحميل حالة الطلب. أعيدي المحاولة.",copied:"تم نسخ رمز التتبّع.",copyError:"تم تحديد الرمز. انسخيه يدويًا.",receiptNote:"احتفظي برقم الطلب للرجوع إليه.",current:"الحالة الحالية",history:"تحديثات الطلب",unknown:"الحالة غير متاحة",statuses:{new:"تم استلام الطلب",reviewing:"قيد المراجعة",confirmed:"تم تأكيد الطلب",preparing:"قيد التجهيز",processing:"قيد التجهيز",shipped:"تم تسليمه لشركة التوصيل",in_transit:"الطلب في الطريق",completed:"تم التسليم",cancelled:"تم إلغاء الطلب"}},
  en:{title:"Track your order",code:"Tracking code",label:"Tracking code or order number",hint:"You can find either one on your order receipt.",find:"Show status",close:"Close",loading:"Looking up your order…",missing:"No order matched this code. Check your receipt and try again.",invalid:"Enter the full code as shown on your receipt.",error:"Could not load the order status. Please try again.",copied:"Tracking code copied.",copyError:"The code is selected. Copy it manually.",receiptNote:"Keep the order number for your records.",current:"Current status",history:"Order updates",unknown:"Status unavailable",statuses:{new:"Order received",reviewing:"Under review",confirmed:"Order confirmed",preparing:"Preparing",processing:"Preparing",shipped:"Handed to carrier",in_transit:"In transit",completed:"Delivered",cancelled:"Cancelled"}},
  he:{title:"מעקב אחר ההזמנה",code:"קוד מעקב",label:"קוד מעקב או מספר הזמנה",hint:"שניהם מופיעים באישור ההזמנה.",find:"הצגת סטטוס",close:"סגירה",loading:"מחפשים את ההזמנה…",missing:"לא נמצאה הזמנה. בדקי את הקוד באישור ההזמנה ונסי שוב.",invalid:"הזיני את הקוד המלא כפי שהוא מופיע באישור ההזמנה.",error:"לא ניתן לטעון את מצב ההזמנה. נא לנסות שוב.",copied:"קוד המעקב הועתק.",copyError:"הקוד מסומן. העתיקי אותו ידנית.",receiptNote:"שמרי את מספר ההזמנה לעיון בהמשך.",current:"מצב נוכחי",history:"עדכוני הזמנה",unknown:"הסטטוס אינו זמין",statuses:{new:"ההזמנה התקבלה",reviewing:"בבדיקה",confirmed:"ההזמנה אושרה",preparing:"בהכנה",processing:"בהכנה",shipped:"הועברה לחברת השילוח",in_transit:"בדרך",completed:"נמסרה",cancelled:"בוטלה"}}
 };
 const verification={
  ar:{hint:"أدخلي رمز التتبّع ورقم الهاتف الذي استخدمتِه عند الطلب.",phone:"رقم هاتف الطلب",country:"مقدمة الهاتف",options:["فلسطين","إسرائيل"],invalidPhone:"أدخلي رقم هاتف صالحًا.",missing:"لم نجد طلبًا يطابق الرمز ورقم الهاتف.",returned:"تم تسجيل مرتجع",exchanged:"تم تسجيل تبديل"},
  en:{hint:"Enter the tracking code and the phone number used for your order.",phone:"Order phone number",country:"Country code",options:["Palestine","Israel"],invalidPhone:"Enter a valid phone number.",missing:"No order matched the code and phone number.",returned:"Return recorded",exchanged:"Exchange recorded"},
  he:{hint:"הזיני את קוד המעקב ואת מספר הטלפון ששימש להזמנה.",phone:"מספר טלפון להזמנה",country:"קידומת מדינה",options:["פלסטין","ישראל"],invalidPhone:"הזיני מספר טלפון תקין.",missing:"לא נמצאה הזמנה התואמת לקוד ולמספר הטלפון.",returned:"נרשמה החזרה",exchanged:"נרשמה החלפה"}
 }[language]||null;
 const base=translations[language]||translations.ar;
 if(!verification)return trackingText("ar");
 return {...base,...verification,statuses:{...base.statuses,returned:verification.returned,exchanged:verification.exchanged}};
}

function formatTrackingDate(value,language){
 const date=new Date(value);
 return value&&!Number.isNaN(date.valueOf())?new Intl.DateTimeFormat(language,{dateStyle:"medium",timeStyle:"short"}).format(date):"";
}

function renderTrackingResult(result,order,labels,language){
 const status=document.createElement("section");
 status.className="tracking-overview";
 if(order.status==="cancelled")status.classList.add("tracking-cancelled");
 const caption=document.createElement("span");
 caption.textContent=labels.current;
 const title=document.createElement("h3");
 title.textContent=labels.statuses[order.status]||labels.unknown;
 const copy=document.createElement("div");
 copy.append(caption,title);
 status.append(copy);
 if(order.status==="shipped"||order.status==="in_transit"){
  const scene=document.createElement("div");
  scene.className="luxury-tracking-scene";
  scene.setAttribute("aria-hidden","true");
  scene.innerHTML='<svg viewBox="0 0 56 36" class="luxury-tracking-truck"><path d="M3 8h30v20H3zM33 13h10l9 9v6H33M43 13v9h9"/><g class="luxury-tracking-wheel"><circle cx="15" cy="28" r="5"/><path d="M15 24v8m-4-4h8"/></g><g class="luxury-tracking-wheel"><circle cx="42" cy="28" r="5"/><path d="M42 24v8m-4-4h8"/></g></svg>';
  status.append(scene);
 }
 result.replaceChildren(status);

 const history=Array.isArray(order.history)?order.history.slice().reverse():[];
 if(!history.length&&order.created_at&&order.status==="new")history.push({status:order.status,changed_at:order.created_at});
 if(!history.length)return;
 const historyTitle=document.createElement("h3");
 historyTitle.className="tracking-history-title";
 historyTitle.textContent=labels.history;
 const timeline=document.createElement("ol");
 timeline.className="tracking-timeline";
 for(const entry of history){
  const row=document.createElement("li");
  const label=document.createElement("strong");
  label.textContent=labels.statuses[entry.status]||labels.unknown;
  row.append(label);
  const formatted=formatTrackingDate(entry.changed_at,language);
  if(formatted){
   const moment=document.createElement("time");
   moment.dateTime=entry.changed_at;
   moment.textContent=formatted;
   row.append(moment);
  }
  if(entry.note){
   const note=document.createElement("p");
   note.textContent=entry.note;
   row.append(note);
  }
  timeline.append(row);
 }
 result.append(historyTitle,timeline);
}

function normalizeCode(code){
 return code.trim().replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)&15))
  .replace(/^espoza[ -]+(?=[0-9])/i,"ESPOZA");
}
function validTrackingCode(code){
 return /^(?:ESPOZA[1-9][0-9]{0,18}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(code);
}
function readPhone(){
 const field=document.getElementById("trackPhone");
 const country=document.getElementById("trackPhoneCountry").value;
 let digits=field.value.replace(/[٠-٩۰-۹]/g,character=>String(character.charCodeAt(0)-(character<="٩"?1632:1776))).replace(/[^0-9]/g,"");
 if(digits.startsWith("00"))digits=digits.slice(2);
 if(/^(970|972)[0-9]{8,10}$/.test(digits))return "+"+digits.slice(0,3)+digits.slice(3).replace(/^0/,"");
 digits=digits.replace(/^0/,"");
 return /^[1-9][0-9]{7,8}$/.test(digits)?country+digits:"";
}
function setPhoneLabels(labels){
 const select=document.getElementById("trackPhoneCountry");
 select.setAttribute("aria-label",labels.country);
 for(const [index,option] of Array.from(select.options).entries())option.textContent=option.value+" "+labels.options[index];
 document.getElementById("trackPhoneLabel").textContent=labels.phone;
}
window.EspozaTracking=Object.freeze({text:trackingText,render:renderTrackingResult,normalizeCode,validCode:validTrackingCode,readPhone,setPhoneLabels});
})();
