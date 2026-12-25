// Policy pages use the same store settings, delivery rates and consent controls as checkout.
window.EspozaPolicies = (() => {
  "use strict";
  const copy = {
    ar: {
      language:"العربية", back:"العودة للمتجر", all:"سياسات المتجر", privacy:"سياسة الخصوصية",
      lead:"كل ما تحتاجينه من لحظة اختيار القطعة حتى استلامها.",
      summaries:{
        delivery:"رسوم الشحن وموعد الوصول", payment:"الدفع وفحص القطعة عند الاستلام",
        exchange:"شروط تبديل القطعة وخطواته", returns:"الحالات المقبولة وطريقة الإبلاغ",
        cancellation:"متى وكيف يمكنكِ إلغاء طلبكِ", privacy:"بياناتكِ وخياراتكِ في المتجر", other:"معلومات إضافية عن التسوّق"
      },
      help:"عندكِ استفسار؟", team:"فريق إسبوزا بخدمتكِ", chat:"تواصلي عبر واتساب",
      terms:"تفاصيل السياسة", print:"طباعة", expand:"عرض الكل", collapse:"طيّ الكل",
      settings:"إدارة تفضيلات الخصوصية", save:"حفظ اختياراتي", dismiss:"إغلاق", saved:"تم حفظ اختياراتكِ على هذا المتصفح.",
      failed:"تعذّر حفظ اختياراتكِ. تحققي من السماح بالتخزين في المتصفح.",
      ads:"قياس أداء الإعلانات عبر Meta", insights:"قياس نشاط المتجر", options:"الخياران اختياريان ويمكنكِ تغييرهما في أي وقت على هذا المتصفح.",
      intro:"توضح هذه السياسة كيف تتعامل Espoza Fashion مع بياناتكِ عند تصفّح المتجر، وتسجيل الدخول، وتقديم طلب أو التواصل معنا.",
      sections:[
        ["الحساب والدخول عبر Google","عند إنشاء حساب، نستخدم اسمكِ وبريدكِ الإلكتروني للتعرّف عليكِ وربطكِ بطلباتكِ. إذا اخترتِ دخول Google، نتلقّى معرّف الحساب والبريد الإلكتروني، وقد نتلقّى الاسم وصورة الملف الشخصي بحسب الأذونات المعروضة. نستخدم هذه البيانات لتسجيل الدخول وإدارة حسابكِ. لا نتلقّى كلمة مرور Google.\n\nيمكنكِ إلغاء ربط المتجر من إعدادات حساب Google. إلغاء الربط يوقف الوصول المستقبلي ولا يحذف تلقائيًا حساب المتجر أو طلباتكِ السابقة."],
        ["الطلبات والتوصيل والفواتير","نستخدم اسمكِ ورقم هاتفكِ وعنوانكِ لتأكيد الطلب وتنسيق التوصيل. نحفظ تفاصيل القطع والمقاسات والألوان والأسعار والخصومات والرسوم لإعداد الفاتورة ومتابعة طلبات الاستبدال أو الإلغاء. عند التتبّع، نطابق رقم الهاتف مع رمز التتبّع أو رقم الطلب. احتفظي بالرمز والفاتورة في مكان خاص."],
        ["التنبيهات والمراجعات والمحادثات","إذا طلبتِ تنبيهًا بعودة قطعة أو تغيّر سعرها نستخدم بيانات الاشتراك لإرسال التنبيه. قد يظهر الاسم المرفق بتقييمكِ مع التقييم بعد نشره.\n\nنستخدم رسائلكِ للرد على استفساراتكِ. قد يمرّ نص المحادثة مع المساعدة الآلية عبر مزوّد لخدمات الذكاء الاصطناعي. تجنّبي إرسال كلمات المرور أو رموز التحقق أو بيانات الدفع في المحادثة."],
        ["ملفات الارتباط وقياس الزيارات","نستخدم التخزين في المتصفح لحفظ اللغة والحقيبة وجلسة الدخول وتفضيلاتكِ. حذف بيانات الموقع قد يسجّل خروجكِ ويمسح خياراتكِ المحفوظة.\n\nعند موافقتكِ على قياس نشاط المتجر، نحلّل فئات البحث والنقرات والمشتريات بمعرّف جلسة مؤقت. وعند موافقتكِ على قياس الإعلانات، قد يرسل Meta Pixel أحداثًا مثل زيارة الصفحة أو شراء قطعة وقيمة الطلب إلى Meta لقياس فعالية الإعلانات. يمكنكِ رفض الخيارين ومتابعة التسوّق."],
        ["من يتعامل مع بياناتكِ؟","نشارك معلومات التسليم اللازمة مع جهة التوصيل. نستخدم Cloudflare لاستضافة الموقع وحمايته، وSupabase لإدارة الحسابات وحفظ الطلبات، وSentry لتشخيص الأعطال. قد تشمل البيانات التقنية عنوان الإنترنت ونوع المتصفح وتفاصيل الخطأ. وقد تُعالج البيانات في بلدان أخرى بحسب مواقع المزوّدين.\n\nإذا تواصلتِ معنا عبر واتساب، تخضع المحادثة أيضًا لسياسة خصوصية واتساب."],
        ["حفظ البيانات وحمايتها","نحتفظ ببيانات الحساب لتقديم خدماته، وبسجلات الطلبات والفواتير للمدة اللازمة لتنفيذ الطلبات ومعالجة الاستفسارات والوفاء بالالتزامات القانونية والمحاسبية. قد نحتاج للاحتفاظ ببعض السجلات بعد طلب حذف الحساب. نقيّد الوصول إلى الفواتير بحسب الحساب والصلاحيات. عند استخدام جهاز مشترك، سجّلي خروجكِ واحذفي أي نسخة نزّلتِها."],
        ["كيف تطلبين نسخة من بياناتكِ أو حذفها؟","راسلينا عبر واتساب لطلب الاطّلاع على بياناتكِ أو تصحيحها أو حذفها أو إغلاق حسابكِ. حدّدي نوع الطلب دون إرسال كلمة مرور أو رمز تحقق. قد نطلب ما يكفي للتأكد من هويتكِ قبل تنفيذ الطلب، ونوضّح لكِ إن تعذّر حذف سجلّ معيّن وسبب ذلك."]
      ],
      google:"إدارة ارتباط حساب Google", request:"طلب بخصوص بياناتي"
    },
    en: {
      language:"English", back:"Back to shop", all:"Store policies", privacy:"Privacy policy",
      lead:"From choosing your piece to receiving your order.",
      summaries:{
        delivery:"Shipping fees and delivery times", payment:"How to pay and inspect your order",
        exchange:"Eligibility and how to exchange an item", returns:"When and how to report a problem",
        cancellation:"When and how to cancel an order", privacy:"Your information and preferences", other:"More shopping information"
      },
      help:"Have a question?", team:"Our team is here to help", chat:"Chat on WhatsApp",
      terms:"Policy details", print:"Print", expand:"Expand all", collapse:"Collapse all",
      settings:"Manage privacy preferences", save:"Save my choices", dismiss:"Close", saved:"Your choices are saved in this browser.",
      failed:"Unable to save your choices. Check that browser storage is enabled.",
      ads:"Ad measurement with Meta", insights:"Store analytics", options:"Both are optional. You can change your choices in this browser at any time.",
      intro:"This policy explains how Espoza Fashion handles your information when you browse, sign in, place an order or contact us.",
      sections:[
        ["Your account and Google sign-in","When you create an account, we use your name and email to identify you and link your orders. If you sign in with Google, we receive your account ID and email. We may also receive your name and profile photo depending on the permissions shown. We use these details to sign you in and manage your account. We do not receive your Google password.\n\nYou can remove the connection in your Google Account. This stops future access without automatically deleting your store account or past orders."],
        ["Orders, delivery and invoices","We use your name, phone number and address to confirm and deliver orders. We record items, sizes, colours, prices, discounts and fees to issue invoices and handle exchanges or cancellations. For tracking, we match your phone number to a tracking code or order number. Keep your code and invoice private."],
        ["Alerts, reviews and conversations","If you request a restock or price alert, we use your subscription details to send it. The name you submit with a review may appear alongside it when published.\n\nWe use your messages to answer your questions. Our automated assistant may send chat text to an AI service provider. Please keep passwords, verification codes and payment details out of messages."],
        ["Cookies and measurement","We use browser storage for your language, bag, sign-in session and preferences. Clearing site data may sign you out and erase saved choices.\n\nIf you opt into store analytics, we measure search categories, clicks and purchases using a temporary session identifier. If you allow ad measurement, Meta Pixel may share events such as page views or purchases and order value with Meta to measure ad performance. You can decline both and still shop."],
        ["Who processes your information?","We share the details needed to deliver your order with the courier. We use Cloudflare for hosting and security, Supabase for accounts and order storage, and Sentry for error diagnostics. Technical data may include your IP address, browser and error details. Providers may process information in other countries.\n\nWhen you contact us via WhatsApp, its privacy policy also applies."],
        ["Retention and security","We keep account details to provide account services. We keep orders and invoices as long as needed to fulfil orders, handle enquiries and meet legal and accounting obligations. We may need to retain some records after a deletion request. We limit access to invoices by account and role. On shared devices, sign out and delete any downloaded copies."],
        ["How to access or delete your data","Contact us on WhatsApp to request access, corrections, deletion or account closure. Describe your request without sending a password or verification code. We may ask for information to confirm your identity first. If we need to retain a record, we will explain why."]
      ],
      google:"Manage your Google connection", request:"Ask about my data"
    },
    he: {
      language:"עברית", back:"חזרה לחנות", all:"מדיניות החנות", privacy:"מדיניות פרטיות",
      lead:"כל מה שחשוב לדעת מבחירת הפריט ועד קבלת ההזמנה.",
      summaries:{
        delivery:"דמי משלוח וזמני אספקה", payment:"אופן התשלום ובדיקת הפריט במסירה",
        exchange:"תנאים ושלבים להחלפת פריט", returns:"מתי ואיך אפשר לדווח על בעיה",
        cancellation:"מתי ואיך אפשר לבטל הזמנה", privacy:"המידע שלך והבחירות שלך", other:"מידע נוסף על הקנייה"
      },
      help:"יש לך שאלה?", team:"הצוות שלנו כאן בשבילך", chat:"כתבי לנו בוואטסאפ",
      terms:"פרטי המדיניות", print:"הדפסה", expand:"הצגת הכול", collapse:"סגירת הכול",
      settings:"ניהול העדפות פרטיות", save:"שמירת הבחירות שלי", dismiss:"סגירה", saved:"הבחירות שלך נשמרו בדפדפן הזה.",
      failed:"שמירת הבחירות נכשלה. בדקי שהדפדפן מאפשר אחסון.",
      ads:"מדידת ביצועי מודעות עם Meta", insights:"מדידת פעילות בחנות", options:"שתי האפשרויות הן לבחירתך. אפשר לשנות אותן בכל עת בדפדפן הזה.",
      intro:"כאן תמצאי הסבר על השימוש של Espoza Fashion במידע שלך בזמן גלישה, התחברות לחשבון, ביצוע הזמנה או פנייה אלינו.",
      sections:[
        ["חשבון והתחברות באמצעות Google","בפתיחת חשבון אנחנו משתמשים בשמך ובכתובת הדוא״ל שלך כדי לזהות אותך ולשייך אלייך את ההזמנות שלך. בהתחברות באמצעות Google מתקבלים מזהה חשבון וכתובת דוא״ל. בהתאם להרשאות המוצגות, ייתכן שיתקבלו גם שם ותמונת פרופיל. המידע משמש להתחברות ולניהול החשבון. סיסמת Google שלך אינה נמסרת לנו.\n\nאפשר להסיר את החיבור בהגדרות חשבון Google. הסרת החיבור עוצרת גישה עתידית ואינה מוחקת אוטומטית את החשבון בחנות או הזמנות קודמות."],
        ["הזמנות, משלוחים וחשבוניות","שמך, מספר הטלפון והכתובת משמשים לאישור ההזמנה ולתיאום המשלוח. פרטי הפריטים, המידות, הצבעים, המחירים, ההנחות והעמלות נשמרים לצורך הפקת חשבוניות וטיפול בהחלפות ובביטולים. במעקב הזמנות אנחנו מתאימים את מספר הטלפון לקוד המעקב או למספר ההזמנה. שמרי את הקוד ואת החשבונית במקום פרטי."],
        ["התראות, ביקורות ושיחות","אם ביקשת התראה על חזרה למלאי או על שינוי מחיר, נשתמש בפרטי ההרשמה לשליחתה. השם שצירפת לביקורת עשוי להופיע לצידה עם פרסומה.\n\nאנחנו משתמשים בהודעות שלך כדי לענות לפניות. העוזרת האוטומטית עשויה להעביר את תוכן השיחה לספק בינה מלאכותית. הימנעי משליחת סיסמאות, קודי אימות ופרטי תשלום בשיחה."],
        ["קובצי עוגיות ומדידה","אנחנו משתמשים באחסון בדפדפן לשמירת השפה, הסל, החיבור לחשבון וההעדפות שלך. מחיקת נתוני האתר עשויה לנתק אותך מהחשבון ולמחוק את הבחירות השמורות.\n\nבהסכמתך נמדוד קטגוריות חיפוש, לחיצות ורכישות בחנות באמצעות מזהה זמני. אם תאשרי מדידת פרסום, Meta Pixel עשוי להעביר ל־Meta אירועים כגון צפייה בעמוד, רכישה ושווי ההזמנה לצורך מדידת יעילות המודעות. אפשר לסרב לשניהם ולהמשיך לקנות."],
        ["מי מטפל במידע שלך?","לחברת המשלוחים נמסרים הפרטים הנחוצים למסירה. אנחנו משתמשים ב־Cloudflare לאחסון ולאבטחת האתר, ב־Supabase לניהול חשבונות והזמנות וב־Sentry לאבחון תקלות. המידע הטכני עשוי לכלול כתובת IP, סוג דפדפן ופרטי שגיאות. ספקים עשויים לעבד את הנתונים במדינות אחרות.\n\nבפנייה דרך WhatsApp חלה גם מדיניות הפרטיות שלה."],
        ["שמירה ואבטחת מידע","פרטי החשבון נשמרים לצורך מתן שירותי החשבון. הזמנות וחשבוניות נשמרות כל עוד הן נדרשות לטיפול בהזמנות ובפניות ולעמידה בחובות חוקיות וחשבונאיות. ייתכן שיידרש לשמור רשומות מסוימות לאחר בקשת מחיקה. הגישה לחשבוניות מוגבלת לפי חשבון והרשאות. במכשיר משותף כדאי להתנתק ולמחוק עותקים שהורדת."],
        ["איך אפשר לעיין במידע או למחוק אותו?","אפשר לפנות בוואטסאפ כדי לבקש לעיין במידע, לתקנו, למחוק אותו או לסגור את החשבון. תארי את הבקשה בלי לשלוח סיסמה או קוד אימות. ייתכן שנבקש פרטים לאימות זהותך לפני הטיפול. אם יש צורך לשמור רשומה מסוימת נסביר מדוע."]
      ],
      google:"ניהול החיבור לחשבון Google", request:"פנייה בנושא המידע שלי"
    }
  };

  const shapes = {
    delivery:'<path d="M2 17V5h12v12H9m5-9h4l4 5v4h-2m-6 0h2m-14 0h3M15 12h6"/><circle cx="7" cy="17.5" r="2.2"/><circle cx="18" cy="17.5" r="2.2"/>',
    payment:'<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 9h20M6 15h3m7 0h2"/>',
    exchange:'<path d="M3 10a9 9 0 0 1 16-3l2 3m0-5v5h-5m5 4a9 9 0 0 1-16 3l-2-3m0 5v-5h5"/>',
    returns:'<path d="m3 8 9 4.5L21 8m-9 4.5V22L3 17.5V7l9-4.5L21 7v4M8 4.5l9 4.6M18 13l-2.5 2.5L18 18m-2.5-2.5h4a2.5 2.5 0 0 1 0 5h-2"/>',
    cancellation:'<path d="M14 22H5a1 1 0 0 1-1-1V4h4m8 0h4v9M8 10h8m-8 4h4m-4 4h2m6-2 6 6m0-6-6 6"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
    privacy:'<path d="M12 2 3.8 5v6c0 5.2 3.4 8.5 8.2 11 4.8-2.5 8.2-5.8 8.2-11V5z"/><path d="m8.5 11.5 2.4 2.4 4.8-5"/>',
    other:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.6"/>',
    arrow:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
    globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M2.5 12h19"/>',
    expand:'<path d="m7 10 5 5 5-5"/>',
    printer:'<path d="M6 7V2h12v5M6 17H2V8h20v9h-4M17.5 11h1"/><path d="M6 14h12v8H6z"/>',
    settings:'<path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2.4"/><circle cx="15" cy="17" r="2.4"/>',
    close:'<path d="M6 6l12 12M6 18 18 6"/>',
    whatsapp:'<path d="M3.8 17A9.7 9.7 0 1 1 7 20.4L2 22z"/><path fill="currentColor" stroke="none" d="M8.1 6.9c.6-.2.9-.1 1.2.5l1 2.2c.2.4-.3 1-.8 1.6-.3.4.3 1.1 1.3 2.1s2.1 1.4 2.3 1.1l1.1-1.3c.3-.3.6-.2 1.1 0l2 1c.7.4.2 1.8-.5 2.4-1.2 1.1-3 .9-5.5-.6S7 12.1 6.7 10c-.2-1.3.6-2.8 1.4-3.1"/>'
  };
  const icon = name => `<svg class="care-icon care-${name}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name]}</svg>`;
  const paragraphs = text => text.split(/\n\s*\n/).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join("");
  function render({root,lang,topics,active,rates,duration,whatsapp,defaultPrivacy}) {
    const c=copy[lang], id=active?.id, privacy=id==="privacy";
    const title=topic=>topic.id==="privacy"?c.privacy:topic.title;
    const heading=active?title(active):c.all;
    const description=active?c.summaries[id]:c.lead;
    const home="?lang="+lang;
    const url=locale=>"https://espoza-fashion.pages.dev/?policy="+(id||"all")+"&lang="+locale;
    document.title=heading+" · Espoza Fashion";
    for (const key of ["storeOgTitle","storeTwitterTitle"]) $(key).content=document.title;
    for (const key of ["storeMetaDescription","storeOgDescription","storeTwitterDescription"]) $(key).content=description;
    $("storeCanonical").href=$("storeOgUrl").content=url(lang);
    document.querySelectorAll("[data-store-alternate]").forEach(node=>node.href=url(node.hreflang==="x-default"?"ar":node.hreflang));

    const action=(key,label,svg)=>`<button type="button" data-care="${key}">${icon(svg)}${label}</button>`;
    const contact=(label)=>whatsapp?`<a class="care-contact" href="https://wa.me/${whatsapp}" target="_blank" rel="noopener noreferrer">${icon("whatsapp")}${esc(label)}</a>`:"";
    const menu=topics.map(topic=>`<a href="${policyUrl(topic.id)}" ${topic===active?'aria-current="page"':""}>
      <span class="care-symbol">${icon(topic.id)}</span>
      <span class="care-label">${esc(title(topic))}${active?"":`<small>${esc(c.summaries[topic.id])}</small>`}</span>
      ${icon("arrow")}</a>`).join("");
    const policyIndex=`<nav class="care-grid" aria-label="${c.all}">${menu}</nav>`;
    const sidebar=`<nav class="care-aside" aria-label="${c.all}"><a class="care-all" href="${policyUrl()}">${icon("arrow")}${c.all}</a>${menu}</nav>`;
    const fees=id!=="delivery"?"":rates.length?`<dl class="care-rates">${rates.map(row=>`<div><dt>${esc(row.name)}</dt><dd><bdi>${esc(deliveryCost(row.price))}</bdi></dd></div>`).join("")}</dl>`:`<p role="status">${esc(deliveryStatusText())}</p>`;
    const clauses=()=>active.entries.map(({code,title,text})=>`<section>
      ${title!==heading?`<h2>${esc(title)}</h2>`:""}${paragraphs(text)}
      ${code==="03"?fees:""}${code==="04"&&duration&&!text.includes(duration)?`<strong>${esc(duration)}</strong>`:""}
    </section>`).join("");
    const controls=action("preferences",c.settings,"settings");
    const privacyText=()=>{
      // A published custom note takes precedence over the introductory paragraph.
      const note=active.entries.map(entry=>entry.text.trim()).filter(s=>s&&s!==defaultPrivacy).join("\n\n");
      return `<div class="care-intro">${paragraphs(note||c.intro)}</div>
        <div class="care-tools">${controls}<button type="button" data-care="toggle">${c.expand}</button></div>
        <div class="care-chapters">${c.sections.map(([title,body],i)=>`
          <details ${i===0?"open":""}>
            <summary><span aria-hidden="true">0${i+1}</span>${esc(title)}<i aria-hidden="true"></i></summary>
            <div>${paragraphs(body)}
            ${i===0?`<a href="https://myaccount.google.com/connections" target="_blank" rel="noopener noreferrer">${c.google}</a>`:""}
            ${i===3?controls:""}${i===c.sections.length-1?contact(c.request):""}</div>
          </details>`).join("")}</div>
        <p role="status" class="care-saved"></p>
        <dialog id="careDialog" aria-labelledby="careDialogTitle">
          ${action("dismiss",c.dismiss,"close")}
          <h2 id="careDialogTitle">${c.settings}</h2><p>${c.options}</p>
          <label><input type="checkbox" id="careInsights">${c.insights}</label>
          <label><input type="checkbox" id="careAds">${c.ads}</label>
          <button type="button" data-care="save">${c.save}</button>
        </dialog>`;
    };
    const article=active?`<div class="care-layout">${sidebar}
      <article aria-labelledby="policiesHeading">
        <div class="care-article-top"><h2>${icon(id)}${c.terms}</h2>${action("print",c.print,"printer")}</div>
        ${privacy?privacyText():clauses()}
      </article></div>`:policyIndex;
    root.classList.toggle("care-detail",!!active);
    root.innerHTML=`
      <div class="care-bar">
        <a id="policyBack" href="${active?policyUrl():home}">${icon("arrow")}<span>${active?c.all:c.back}</span></a>
        <a class="care-brand" dir="ltr" href="${home}">ESPOZA<small>FASHION BRAND</small></a>
        <button type="button" data-care="language" aria-haspopup="dialog" aria-controls="storeLanguageDialog">${icon("globe")}${c.language}${icon("expand")}</button>
      </div>
      <div class="care-hero">
        <div><span class="care-kicker" lang="en" dir="ltr">CLIENT CARE</span>
        <h1 id="policiesHeading">${esc(heading)}</h1><p>${esc(description)}</p></div>
      </div>
      <div id="careContent">${article}</div>
      <div class="care-print" dir="ltr">espoza-fashion.pages.dev ${whatsapp?' · WhatsApp +'+whatsapp:''}</div>
      ${whatsapp?`<div class="care-help"><div><b>${c.help}</b><span>${c.team}</span></div>${contact(c.chat)}</div>`:""}`;
    root.querySelector('[data-care="language"]').onclick=()=>$("storeLanguageDialog").showModal();
    if(active)root.querySelector('[data-care="print"]').onclick=()=>window.print();
    if(privacy)bindPrivacy(root,c);
  }

  function bindPrivacy(root,c) {
    const dialog=$("careDialog");
    const controls=key=>root.querySelectorAll('[data-care="'+key+'"]');
    const chapters=[...root.querySelectorAll("details")];
    const expanded=()=>chapters.every(item=>item.open);
    const toggle=controls("toggle")[0];
    const update=()=>{toggle.textContent=expanded()?c.collapse:c.expand;};
    chapters.forEach(item=>item.ontoggle=update);
    toggle.onclick=()=>{
      const open=!expanded();
      chapters.forEach(item=>item.open=open);
      update();
    };
    controls("preferences").forEach(button=>button.onclick=()=>{
      $("careInsights").checked=!!window.ShopInsights?.enabled();
      $("careAds").checked=window.EspozaMetaPixel?.preference()==="yes";
      dialog.showModal();
    });
    controls("dismiss")[0].onclick=()=>dialog.close();
    controls("save")[0].onclick=()=>{
      const insights=$("careInsights").checked, ads=$("careAds").checked;
      $("shopMeasure").checked=insights;
      setAnalyticsPreference(ads,insights);
      dialog.close();
      const saved=window.ShopInsights?.enabled()===insights&&window.EspozaMetaPixel?.preference()===(ads?"yes":"no");
      root.querySelector(".care-saved").textContent=saved?c.saved:c.failed;
      toast(saved?c.saved:c.failed);
    };
  }

  // Print the full text while keeping the reader's open chapters intact afterwards.
  let folded=[];
  window.addEventListener("beforeprint",()=>{
    if(folded.length)return;
    folded=[...document.querySelectorAll("#storePolicyPage details:not([open])")];
    folded.forEach(item=>item.open=true);
  });
  window.addEventListener("afterprint",()=>{
    folded.forEach(item=>item.open=false);
    folded=[];
  });
  return {render};
})();
