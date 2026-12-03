(() => {
"use strict";
function trackingText(language){
 const translations={
  ar:{title:"تتبّعي طلبك",code:"رمز التتبّع",label:"رمز التتبّع",hint:"أدخلي الرمز من الإيصال ورقم الهاتف المستخدم في الطلب.",phone:"رقم الهاتف",country:"مفتاح الدولة",returned:"مرتجع",find:"عرض الحالة",close:"إغلاق",loading:"جارٍ البحث عن الطلب…",missing:"تعذّر التحقق من الطلب. راجعي الرمز والهاتف أو حاولي لاحقًا.",invalid:"أدخلي الرمز كاملًا كما يظهر في الإيصال.",error:"تعذّر تحميل حالة الطلب. أعيدي المحاولة.",copied:"تم نسخ رمز التتبّع.",copyError:"تم تحديد الرمز. انسخيه يدويًا.",receiptNote:"احتفظي برقم الطلب للرجوع إليه.",current:"الحالة الحالية",history:"تحديثات الطلب",unknown:"الحالة غير متاحة",statuses:{new:"تم استلام الطلب",reviewing:"قيد المراجعة",confirmed:"تم تأكيد الطلب",preparing:"قيد التجهيز",processing:"قيد التجهيز",shipped:"تم تسليمه لشركة التوصيل",in_transit:"الطلب في الطريق",completed:"تم التسليم",cancelled:"تم إلغاء الطلب"}},
  en:{title:"Track your order",code:"Tracking code",label:"Tracking code",hint:"Enter the code from your receipt and the phone number used for the order.",phone:"Phone number",country:"Country calling code",returned:"Returned",find:"Show status",close:"Close",loading:"Looking up your order…",missing:"We couldn’t verify the order. Check the code and phone number or try again later.",invalid:"Enter the full code as shown on your receipt.",error:"Could not load the order status. Please try again.",copied:"Tracking code copied.",copyError:"The code is selected. Copy it manually.",receiptNote:"Keep the order number for your records.",current:"Current status",history:"Order updates",unknown:"Status unavailable",statuses:{new:"Order received",reviewing:"Under review",confirmed:"Order confirmed",preparing:"Preparing",processing:"Preparing",shipped:"Handed to carrier",in_transit:"In transit",completed:"Delivered",cancelled:"Cancelled"}},
  he:{title:"מעקב אחר ההזמנה",code:"קוד מעקב",label:"קוד מעקב",hint:"הזיני את הקוד מהאישור ואת מספר הטלפון ששימש להזמנה.",phone:"מספר טלפון",country:"קידומת מדינה",returned:"הוחזרה",find:"הצגת סטטוס",close:"סגירה",loading:"מחפשים את ההזמנה…",missing:"לא הצלחנו לאמת את ההזמנה. בדקי את הקוד ואת מספר הטלפון או נסי שוב מאוחר יותר.",invalid:"הזיני את הקוד המלא כפי שהוא מופיע באישור ההזמנה.",error:"לא ניתן לטעון את מצב ההזמנה. נא לנסות שוב.",copied:"קוד המעקב הועתק.",copyError:"הקוד מסומן. העתיקי אותו ידנית.",receiptNote:"שמרי את מספר ההזמנה לעיון בהמשך.",current:"מצב נוכחי",history:"עדכוני הזמנה",unknown:"הסטטוס אינו זמין",statuses:{new:"ההזמנה התקבלה",reviewing:"בבדיקה",confirmed:"ההזמנה אושרה",preparing:"בהכנה",processing:"בהכנה",shipped:"הועברה לחברת השילוח",in_transit:"בדרך",completed:"נמסרה",cancelled:"בוטלה"}}
 };
 return translations[language]||translations.ar;
}

function formatTrackingDate(value,language){
 const date=new Date(value);
 return value&&!Number.isNaN(date.valueOf())?new Intl.DateTimeFormat(language,{dateStyle:"medium",timeStyle:"short"}).format(date):"";
}

function renderTrackingResult(result,order,labels,language){
 const status=document.createElement("section");
 status.className="tracking-overview";
 if(["cancelled","returned","refunded"].includes(order.status))status.classList.add("tracking-cancelled");
 const caption=document.createElement("span");
 caption.textContent=labels.current;
 const title=document.createElement("h3");
 const statusLabel=value=>["returned","refunded"].includes(value)?labels.returned:labels.statuses[value]||labels.unknown;
 title.textContent=statusLabel(order.status);
 status.append(caption,title);
 result.replaceChildren(status);
 const stages=["new","confirmed","preparing","in_transit","completed"];
 const aliases={reviewing:"new",processing:"preparing",shipped:"in_transit"};
 const active=stages.indexOf(aliases[order.status]||order.status);
 if(active>=0){
  const progress=document.createElement("ol");
  progress.className="tracking-progress";
  for(const [index,stage] of stages.entries()){
   const item=document.createElement("li");
   item.textContent=statusLabel(stage);
   if(index<=active)item.classList.add("reached");
   if(index===active)item.setAttribute("aria-current","step");
   progress.append(item);
  }
  result.append(progress);
 }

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
  label.textContent=statusLabel(entry.status);
  row.append(label);
  const formatted=formatTrackingDate(entry.changed_at,language);
  if(formatted){
   const moment=document.createElement("time");
   moment.dateTime=entry.changed_at;
   moment.textContent=formatted;
   row.append(moment);
  }
  timeline.append(row);
 }
 result.append(historyTitle,timeline);
}

function validTrackingCode(code){return /^(?:ESPOZA-[A-HJ-NP-Z2-9]{8}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(code);}
window.EspozaTracking=Object.freeze({text:trackingText,render:renderTrackingResult,validCode:validTrackingCode});
})();
