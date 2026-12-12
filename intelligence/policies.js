// Curated parallel question families. The client stores each answer only once.
const StorePolicies=(()=>{
const topics=[];
function add(id,key,code,...rows){
 const byLang={};
 for(const [i,l] of ['ar','en','he'].entries()){
  const [text,...questions]=rows[i].split('|');
  if(questions.length!==5)throw Error(id+l);
  byLang[l]={text,questions};
 }
 topics.push({id,key,code,byLang});
}
add('overview','policy','',
'أكيد 🌷 شو حابّة تعرفي؟ عندنا استبدال خلال ٢٤ ساعة بشروطه، وإرجاع بس لعيب مصنعي واضح. بتقدري تسألي كمان عن المعاينة، الدفع، التوصيل، الإلغاء أو الخصوصية.|شو سياسات المحل|وين بلاقي سياسة المتجر|شو نظامكم بالبيع|فهميني الشروط عندكم|بدي اعرف القوانين قبل ما اطلب',
'Happy to help! Exchanges can be requested within 24 hours, subject to conditions. Returns are for clear manufacturing defects only. Want details on inspection, payment, shipping, cancellation or privacy?|what are your store policies|where can I see the terms|how do your shop rules work|what should I know before I order|can I read the store policy',
'בשמחה! אפשר לבקש החלפה תוך 24 שעות בתנאים מסוימים. החזרה אפשרית רק במקרה של פגם ברור בייצור. תרצי לשמוע על בדיקה, תשלום, משלוח, ביטול או פרטיות?|מה המדיניות של החנות|איפה התקנון שלכם|מה התנאים לפני שמזמינים|איפה רואים את הנהלים|מה הכללים של החנות');
add('exchange','exchange','01',
'بتقدري تطلبي تبديل خلال 24 ساعة من وقت الاستلام. خلي القطعة بحالتها الأصلية، من غير استخدام ومع التاغات عليها. ابعتيلنا عالواتساب اسمها وشو حابّة تبدّلي. |شو شروط التبديل|في تبديل عندكو|بقدر استبدل القطعة|كيف ببدل اللي اشتريته|عندكم سياسة استبدال',
'You can request an exchange within 24 hours of receipt. Keep it unused, in its original condition with tags attached. Message us on WhatsApp with the item and what you’d like instead.|can I swap my item|what are the exchange rules|how do I get a replacement|do you allow exchanges|can I change an item I bought',
'אפשר לבקש החלפה תוך 24 שעות מהקבלה. שמרי על הפריט במצב המקורי, בלי שימוש ועם התוויות מחוברות. כתבי לנו בוואטסאפ מה קיבלת ומה תרצי במקום.|יש אפשרות להחלפה|מה מדיניות ההחלפות|אפשר להחליף פריט שקניתי|מה התנאים להחלפה|איך עושים החלפה');
add('deadline','exchange','01',
'معكِ 24 ساعة من لحظة الاستلام عشان تطلبي التبديل. إذا مرّ أكتر، ما بقدر أضمن قبول الطلب. احكي معنا عالواتساب، وخلي القطعة من غير استخدام مع تاغاتها.|قديش معي وقت ابدل|بقدر ابدل بعد اسبوع|مر يومين بزبط تبديل|من متى بتنحسب مهلة الاستبدال|لحد امتى مسموح اغيرها',
'The exchange window is 24 hours from delivery. If that’s passed, message us on WhatsApp to check. Please keep the item unused with the tags on.|how long have I got to swap it|can I exchange after a week|when does the exchange window start|is two days too late to exchange|what is the exchange deadline',
'יש לך 24 שעות מרגע הקבלה לבקש החלפה. אם הזמן עבר, דברי איתנו בוואטסאפ כדי לבדוק. שמרי על הפריט ללא שימוש ועם התוויות.|עד מתי אפשר להחליף|אפשר להחליף אחרי שבוע|מתי מתחילות שעות ההחלפה|עברו יומיים אפשר להחליף|כמה זמן יש לי להחלפה');
add('tags','exchange','01',
'للتبديل لازم التاغات الأصلية تضلّ راكبة والقطعة تضلّ زي ما استلمتيها، من غير استخدام. إذا شلتي التاغ أو لبستيها، الشرط مش متحقّق. تواصلي معنا عالواتساب للتأكد.|قصيت التاغ بقدر ابدل|شلت الكرتونة عن الفستان|لبستها مرة بزبط اغيرها|لازم اخلي الليبل|غسلت القطعة ببدلوها',
'For an exchange, the original tags need to stay attached and the item must be unused and in its original condition. If it’s been worn or the tags are off, check with us on WhatsApp.|took the tag off can I swap|can I exchange a washed dress|do I need to keep the label|what if I wore it once|can I cut off the price tag',
'להחלפה צריך להשאיר את התוויות המקוריות מחוברות ולשמור על הפריט במצבו המקורי ללא שימוש. אם כבר הסרת תווית או לבשת אותו, פני אלינו בוואטסאפ לבדיקה.|הורדתי את התווית אפשר להחליף|לבשתי פעם אחת אפשר להחליף|צריך להשאיר את הטיקט|אפשר להחליף אחרי כביסה|גזרתי את התווית מה עושים');
add('fit','exchange','01',
'إذا المقاس ما زبط، ابعتيلنا عالواتساب خلال 24 ساعة من الاستلام اسم القطعة والمقاس اللي بدّك ياه. خليها بحالتها الأصلية مع التاغات ومن غير استخدام. المقاس البديل حسب المتوفر.|طلعت ضيقة علي شو اعمل|القياس مش زابط|وصلتني واسعة كتير|ممكن اخد نفس الفستان اصغر|لو ما ناسبتني المرة هاي',
'Wrong size? WhatsApp us within 24 hours of delivery with the item and preferred size. Keep it in its original condition, unused with tags on. The replacement depends on availability.|what if it doesn’t fit|it arrived too tight|can I get one size smaller instead|the dress is way too big|what if I picked the wrong size',
'המידה לא מתאימה? כתבי לנו בוואטסאפ תוך 24 שעות מהקבלה עם שם הפריט והמידה שתרצי. שמרי אותו במצבו המקורי ללא שימוש ועם התוויות. ההחלפה תלויה במלאי.|המידה לא יושבת טוב|השמלה הגיעה קטנה מדי|אפשר אותו דגם במידה גדולה יותר|זה רחב עליי מה עושים|מה אם טעיתי במידה');
add('exchangeFee','exchange','01',
'ما عندي رسم تبديل مؤكّد. ابعتيلنا عالواتساب خلال 24 ساعة من الاستلام عشان نتأكد من التكلفة قبل ما تبعتي القطعة.|كم بكلف التبديل|مين بدفع شحن الاستبدال|التبديل ببلاش|ع التبديل في رسوم|بدفع توصيل مرتين لو بدلت',
'I can’t confirm an exchange fee. WhatsApp us within 24 hours of receipt to check the cost before sending anything back.|are exchanges free|who covers shipping for an exchange|will I pay delivery twice if I swap|is there a replacement fee|what does a size swap cost',
'אין לי מחיר מאומת להחלפה. כתבי לנו בוואטסאפ תוך 24 שעות מהקבלה כדי לבדוק עלות לפני שאת שולחת את הפריט.|כמה עולה החלפה|מי משלם על משלוח להחלפה|החלפה בחינם|יש עמלה על החלפת מידה|אצטרך לשלם פעמיים על משלוח בהחלפה');
add('return','return','06',
'الإرجاع عندنا بس لو في عيب مصنعي واضح. إذا لاحظتي عيب، ابعتيلنا عالواتساب تفاصيل الطلب ووصف المشكلة عشان نراجعها معكِ.|شو سياسة الترجيع|كيف برجع قطعة|عندكم استرجاع|شو شروط رد البضاعة|امتى بتقبلوا الارجاع',
'We accept returns only for a clear manufacturing defect. Send your order details and a description of the issue on WhatsApp so we can review it.|what is your return policy|when can I return something|do you take items back|how do returns work here|what makes an item eligible for return',
'אפשר להחזיר פריט רק אם יש פגם ברור בייצור. כתבי לנו בוואטסאפ את פרטי ההזמנה ותיאור הבעיה כדי שנבדוק יחד.|מה מדיניות ההחזרות|איך מחזירים משהו לחנות|באיזה מקרה מותר להחזיר|מקבלים החזרות אצלכם|מה התנאים להחזרת מוצר');
add('defect','return','06',
'آسفة إنك واجهتي هالمشكلة. لو العيب مصنعي وواضح، بنقبل الإرجاع. ابعتيلنا عالواتساب تفاصيل الطلب ووصف العيب قبل ما ترجّعيها عشان نحدّد الخطوة الجاية.|وصلتني القطعة فيها عيب|لقيت الخياطة مفكوكة|الفستان طلع مقطوع|وصلني طقم تالف|شو اعمل لو السحاب خربان',
'Sorry that happened. If it’s a clear manufacturing defect, a return is possible. WhatsApp us the order details and what went wrong so we can review it first.|my item arrived damaged|the seam came apart|the zipper arrived broken|there is a tear in my dress|what if the item is faulty',
'מצטערת לשמוע. אם מדובר בפגם ברור בייצור אפשר להחזיר. שלחי בוואטסאפ את פרטי ההזמנה ותיאור התקלה כדי שנוכל לבדוק לפני ההחזרה.|קיבלתי פריט פגום|הרוכסן הגיע שבור|נפתח תפר בשמלה|מצאתי קרע בבגד|החליפה הגיעה עם פגם');
add('mind','return','06+01',
'لو بس غيّرتي رأيك، الإرجاع مش متاح لأنه مخصّص لعيب مصنعي واضح. بس بتقدري تطلبي تبديل عالواتساب خلال 24 ساعة من الاستلام إذا القطعة بحالتها الأصلية، من غير استخدام والتاغات عليها.|شو لو ما عجبني اللون|بطلت حابة الفستان بقدر ارجعه|ما حبيت الطقم شو الحل|برجعها لو غيرت رأيي|اذا ما عجبني الموديل',
'Changing your mind isn’t covered by returns, which require a clear manufacturing defect. You can request an exchange via WhatsApp within 24 hours of receipt if it’s unused, in original condition with tags attached.|what if I don’t like it|can I return it if I change my mind|the colour isn’t for me|can I return an unwanted gift|not loving the style can I return it',
'החזרה אפשרית רק במקרה של פגם ברור בייצור. אם התחרטת, תוכלי לבקש החלפה בוואטסאפ תוך 24 שעות מהקבלה, במצב מקורי ללא שימוש ועם התוויות מחוברות.|לא אהבתי את הצבע|התחרטתי אפשר להחזיר|הדגם לא לטעמי|מה אם לא אוהב את השמלה|אפשר להחזיר מתנה שלא אהבתי');
add('refund','return','06',
'الإرجاع بس لعيب مصنعي واضح. ما عندي تأكيد عن طريقة ردّ المصاري أو المدة أو مين بتحمّل الشحن. راسلينا عالواتساب بتفاصيل الطلب قبل إرسال القطعة.|متى برجعولي المصاري|مين بدفع توصيل الارجاع|الاسترداد كاش ولا كيف|بيرجع المبلغ كامل|شو رسوم الترجيع',
'Returns require a clear manufacturing defect. I can’t confirm refund timing, method or return shipping fees. Please check with us on WhatsApp before sending the item.|how long till my refund|who pays for return shipping|is the refund in cash|will I get the full amount back|are returns free of charge',
'החזרה אפשרית רק בגלל פגם ברור בייצור. אין לי מידע מאומת על מועד הזיכוי, השיטה או עלות המשלוח חזרה. פני אלינו בוואטסאפ לפני השליחה.|מתי מחזירים את הכסף|מי משלם על משלוח חזרה|הזיכוי במזומן|אקבל החזר מלא|יש דמי החזרה');
add('inspect','payment','02',
'آه، بتقدري تعايني القطعة وقت توصل وقبل الدفع. شيّكي عاللون والمقاس والتفاصيل وقارنيها بطلبكِ. لو في اختلاف، احكي معنا عالواتساب.|بقدر افتح الكيس قبل ما ادفع|في معاينة عند الباب|بشوف القطعة قبل الحساب|ممكن اتفقد الشحنة|بفتح الطلب قدام المندوب',
'Yes, you can inspect the item on arrival before paying. Check the size, colour and details against your order. If something’s off, message us on WhatsApp.|can I inspect it before paying|can I check the package at the door|can I look at the item first|can I open the bag on delivery|can I check the colour before payment',
'כן, אפשר לבדוק את הפריט כשהוא מגיע לפני התשלום. בדקי את המידה, הצבע והפרטים מול ההזמנה. אם משהו לא תואם כתבי לנו בוואטסאפ.|אפשר לפתוח לפני שמשלמים|מותר לבדוק ליד השליח|רואים את המוצר לפני התשלום|אפשר לפתוח את השקית בקבלה|אפשר לבדוק צבע לפני שמשלמת');
add('try','payment','02',
'المعاينة مسموحة قبل الدفع، بس ما عندي تأكيد إنك بتقدري تلبسي القطعة للتجربة أو إن المندوب بستنى. خلّينا نتأكد عالواتساب قبل الطلب.|بقدر اقيس قبل ما ادفع|المندوب بستنى اجربها|بزبط البس الفستان عند الاستلام|مسموح قياس عالباب|المعاينة يعني بجربها',
'You can inspect the item before paying. I can’t confirm that you can try it on or that the courier will wait. Check with us on WhatsApp before ordering.|can I try it on before paying|will the driver wait while I change|can I wear it at the door|does inspection include a fitting|can I try on the dress on arrival',
'אפשר לבדוק את הפריט לפני התשלום. אין לי אישור למדידה או להמתנה של השליח. כדאי לברר בוואטסאפ לפני ההזמנה.|אפשר למדוד לפני התשלום|השליח יחכה שאמדוד|אפשר ללבוש ליד השליח|הבדיקה כוללת מדידה|מותר למדוד כשהמשלוח מגיע');
add('wrong','payment','02',
'إذا وصلتكِ قطعة غير اللي طلبتيها، قارني اللون والمقاس والتفاصيل مع طلبكِ وقت المعاينة وقبل الدفع، واحكي معنا عالواتساب فورًا عشان نراجعها.|بعتولي لون غلط|وصلني قياس غير اللي طلبته|القطعة غير الصورة|وصلني موديل ثاني|استلمت طلب مش الي',
'If the item isn’t what you ordered, check its size, colour and details against your order during inspection before paying. Contact us on WhatsApp right away.|they sent the wrong size|this is not what I ordered|the colour doesn’t match the photo|a different style arrived|I got someone else’s parcel',
'אם קיבלת משהו שונה מההזמנה, בדקי את הצבע, המידה והדגם לפני התשלום ופני אלינו מיד בוואטסאפ.|קיבלתי צבע שונה|שלחתם מידה לא נכונה|הדגם לא כמו בתמונה|הגיע משהו שלא הזמנתי|קיבלתי חבילה של מישהי אחרת');
add('fees','delivery','03',
'أجرة التوصيل حسب منطقتكِ. بتشوفيها لحالها بملخّص الطلب وبتنضاف عالمجموع قبل ما تأكدي. |قديش التوصيل|شو أسعار الشحن|التوصيل محسوب بالسعر|وين بشوف رسوم التوصيل|المشوار ببلاش ولا عليه حساب',
'Delivery depends on your area. You’ll see it listed separately and added to your total before you confirm.|how much is delivery|is shipping already included|where can I see the delivery cost|is delivery free|what do you charge for shipping',
'המשלוח תלוי באזור שלך. המחיר מופיע בנפרד בסיכום ומתווסף לסכום הכולל לפני האישור.|כמה עולה המשלוח|משלוח כלול במחיר|איפה רואים את דמי המשלוח|המשלוח בחינם|איך מחשבים מחיר משלוח');
add('timing','delivery','04',
'وقت الوصول بيعتمد على منطقتكِ. بتلاقي التقدير الحالي بصفحة القطعة وبالسلّة. ما بقدر أضمن يوم محدد، ولطلب قائم اسألينا عالواتساب.|قديش بتوخذ الشحنة|بتلحق توصل بكرا|كم يوم لبين ما يوصل|متى التوصيل المتوقع|في موعد مضمون للوصول',
'Timing depends on the area. Check the estimate on the item page or in your bag. I can’t promise a date. For an existing order, ask us on WhatsApp.|how many days does shipping take|could it arrive tomorrow|when should my parcel get here|can you guarantee delivery by Friday|what’s the delivery estimate',
'זמן ההגעה תלוי באזור. ההערכה מופיעה בעמוד הפריט ובסל. אין אפשרות להבטיח יום מסוים. להזמנה קיימת כתבי לנו בוואטסאפ.|כמה ימים לוקח משלוח|זה יכול להגיע מחר|מתי החבילה אמורה להגיע|מתחייבים למשלוח עד שישי|מה זמן האספקה המשוער');
add('cancel','cancel','05',
'بتقدري تلغي مجانًا قبل ما تطلع الشحنة من المتجر. ابعتي تفاصيل الطلب عالواتساب بأسرع وقت لنتأكد من حالته. أنا ما بقدر ألغي الطلب من هون.|كيف بكنسل الطلب|بدي الغي قبل الشحن|بطلت بدي الطرد|في غرامة عالالغاء|شو سياسة الالغاء',
'Cancellation is free before the parcel leaves the store. WhatsApp us your order details as soon as possible to check its status. I can’t cancel it in this chat.|how do I cancel my purchase|can I cancel before it ships|I don’t want my parcel anymore|is there a cancellation charge|what’s your cancellation policy',
'אפשר לבטל בחינם לפני שהמשלוח יוצא מהחנות. שלחי לנו בהקדם את פרטי ההזמנה בוואטסאפ לבדיקת הסטטוס. אין לי אפשרות לבטל כאן בצ׳אט.|איך מבטלים הזמנה|אפשר לבטל לפני השליחה|לא רוצה את החבילה יותר|יש קנס על ביטול|מה מדיניות הביטול');
add('shipped','cancel','05',
'إذا الشحنة طلعت، ما بقدر أضمن الإلغاء أو إنه يكون مجاني. ابعتيلنا عالواتساب فورًا لنتأكد شو الخيارات المتاحة. الإلغاء المجاني قبل خروج الشحنة.|بقدر الغي بعد الشحن|الشحنة طلعت وبدي اكنسل|بزبط الغي وهي بالطريق|الطلب مع المندوب كيف بوقفه|انشحنت ولسا بدي الغي',
'If it’s already on its way, I can’t guarantee cancellation or waive fees. Contact us on WhatsApp right away. Free cancellation applies before dispatch.|can I cancel after dispatch|it shipped and I want to cancel|can I cancel while it’s in transit|how do I stop a parcel with the driver|is cancellation free after shipping',
'אם המשלוח כבר יצא, אי אפשר להבטיח ביטול או פטור מעלות. דברי איתנו מיד בוואטסאפ. ביטול בחינם אפשרי לפני היציאה מהחנות.|אפשר לבטל אחרי שהמשלוח יצא|נשלח ואני רוצה לבטל|אפשר ביטול בדרך|החבילה אצל השליח איך עוצרים|ביטול אחרי שליחה בחינם');
add('privacy','privacy','07',
'اسمكِ ورقمكِ وعنوانكِ بنستخدمهم بس لتجهيز طلبكِ وتوصيله. إذا عندك سؤال عن بيانات طلبكِ احكي معنا عالواتساب، وما تبعتي بياناتكِ هون.|شو سياسة الخصوصية|ليش بدكم رقمي|شو بتعملوا ببياناتي|عنواني لشو بتستخدموه|مين بستعمل معلومات الطلب',
'We use your name, number and address only to process and deliver your order. Ask us on WhatsApp about your order data. Please don’t post personal details here.|how do you use my info|why do you need my number|what’s your privacy policy|what do you do with my address|who uses my order information',
'אנחנו משתמשים בשם, בטלפון ובכתובת רק לטיפול בהזמנה ולמסירה. לשאלות על המידע שלך פני אלינו בוואטסאפ. אל תכתבי כאן פרטים אישיים.|מה מדיניות הפרטיות|למה צריך מספר טלפון|מה עושים עם המידע שלי|למה אתם צריכים כתובת|מי משתמש בפרטי ההזמנה');
add('pay','payment','08',
'بتدفعي إلكتروني بس وقت الاستلام، بعد ما تعايني القطعة. ما في دفعة مسبقة.|كيف بدفعلكم|الدفع قبل ولا بعد|شو طرق الدفع عندكو|بحاسب لما يوصل الطلب|شو نظام الدفع',
'You pay electronically on delivery, after you inspect the item. There’s no advance payment.|what payment methods do you accept|when am I charged|how do I pay you|do I pay at the door|what’s the payment policy',
'התשלום אלקטרוני בלבד במעמד המסירה, אחרי שבדקת את הפריט. אין צורך לשלם מראש.|איך משלמים לכם|מתי מחייבים אותי|מה דרכי התשלום|משלמים בקבלה|מה מדיניות התשלום');
add('deposit','payment','08',
'لا، ما في عربون ولا دفعة مقدّم. الدفع إلكتروني بس لما توصلكِ القطعة وبعد المعاينة.|لازم عربون|بدكم دفعة اولى|ادفع اشي من هلا|في مقدم للحجز|لازم احول مبلغ قبلها',
'No deposit or prepayment is required. You pay electronically when the order arrives, after inspection.|is a deposit required|do I owe anything upfront|should I send money now|do you need a down payment|must I pay before you ship',
'לא צריך מקדמה או תשלום מראש. משלמים אלקטרונית בזמן המסירה אחרי הבדיקה.|צריך מקדמה|משלמים משהו מראש|צריך להעביר כסף עכשיו|חייבים לשלם לפני המשלוח|יש דמי שריון מראש');
add('cash','payment','08',
'حسب سياسة المتجر الدفع إلكتروني فقط، يعني مش كاش. بتدفعي وقت الاستلام بعد ما تعايني القطعة.|بتوخذوا كاش|بزبط نقدي|بعطي المندوب مصاري بايدو|الدفع نقدا مسموح|كاش ولا الكتروني',
'The store accepts electronic payment only, not cash. Payment is due on delivery after inspection.|can I pay in cash|cash or electronic|can I hand the driver cash|are cash payments accepted|is your store cashless',
'לפי המדיניות משלמים אלקטרונית בלבד, בלי מזומן. התשלום במסירה אחרי הבדיקה.|מקבלים מזומן|אפשר לשלם במזומן לשליח|מזומן או אלקטרוני|אפשר שטרות|התשלום במזומן מותר');
add('card','payment','08',
'الدفع إلكتروني وقت الاستلام بعد المعاينة، من غير مقدّم. نوع البطاقة أو التطبيق المقبول مش مذكور، فالأفضل تتأكدي عالواتساب قبل الطلب.|بقدر ادفع بالبطاقة|بتقبلو فيزا|بزبط تحويل بنكي|بتدعموا تقسيط|اي تطبيق دفع بستعمل',
'You pay electronically on delivery after inspection, with nothing upfront. The policy doesn’t list specific cards, apps or instalments. Please confirm on WhatsApp first.|can I pay by card|do you take Visa|is a bank transfer possible|can I pay in instalments|which payment app do I need',
'משלמים אלקטרונית במסירה אחרי הבדיקה, ללא מקדמה. אין פירוט של כרטיסים, אפליקציות או תשלומים. כדאי לבדוק בוואטסאפ לפני ההזמנה.|מקבלים כרטיס אשראי|ויזה מתקבל אצלכם|אפשר העברה בנקאית|אפשר לשלם בתשלומים|באיזו אפליקציה משלמים');
add('difference','exchange','01+06',
'التبديل يعني تطلبي قطعة أو قياس بدل اللي وصلكِ خلال 24 ساعة من الاستلام، بشرط تضلّ بحالتها الأصلية من غير استخدام والتاغات عليها. الإرجاع بس لعيب مصنعي واضح. للحالتين راسلينا عالواتساب.|شو الفرق بين التبديل والترجيع|عندكم استبدال واسترجاع|شو سياسة الارجاع والتبديل|بقدر ابدل او ارجع|ترجيع ولا بس تغيير',
'For an exchange, contact us within 24 hours of receipt with the item unused, in original condition and tagged. Returns require a clear manufacturing defect. Message us on WhatsApp for either.|what is the difference between exchange and return|are returns and exchanges allowed|can I return or swap|exchange or money back|tell me your return and replacement rules',
'להחלפה פני אלינו תוך 24 שעות מהקבלה כשהפריט במצב מקורי, ללא שימוש ועם התוויות. החזרה אפשרית רק בגלל פגם ברור בייצור. בשני המקרים כתבי לנו בוואטסאפ.|מה ההבדל בין החלפה להחזרה|אפשר להחזיר או להחליף|מה מדיניות החלפות והחזרות|החלפה או החזר כספי|יש גם החזרות וגם החלפות');
add('address','delivery','04',
'اكتبي بالطلب عنوان واضح ورقم تلفون بتردّي عليه عشان ينسّقوا التوصيل. لو بدك تعدّلي عنوان بعد التأكيد احكي معنا عالواتساب بسرعة، ما بقدر أغيّره من هون.|شو اكتب بعنوان التوصيل|نسيت احط رقم البيت|كيف اعدل العنوان بعد الطلب|غلطت برقم التلفون للطلب|شو معلومات التوصيل المطلوبة',
'Use a clear delivery address and a reachable phone number at checkout. If you’ve already ordered, message us on WhatsApp quickly to check whether an update is possible. I can’t edit it here.|what delivery details are needed|I forgot my house number|can I update my shipping address|I typed the wrong phone number|how should I write my address',
'כתבי בהזמנה כתובת ברורה ומספר טלפון זמין. אם כבר הזמנת, כתבי לנו בהקדם בוואטסאפ כדי לבדוק אם ניתן לעדכן. אין אפשרות לערוך כאן.|מה לרשום בכתובת למשלוח|שכחתי מספר בית|איך משנים כתובת אחרי ההזמנה|טעיתי במספר הטלפון בהזמנה|אילו פרטים צריך למשלוח');
add('track','tracking','',
'افتحي «تتبّع طلبي» ودخّلي الرمز من الإيصال. اختاري مفتاح البلد واكتبي نفس رقم التلفون اللي طلبتي فيه، وبعدين اضغطي «عرض الحالة». إذا ما ظهر الطلب، راجعي الرقم والرمز. ضاع الإيصال؟ احكي معنا عالواتساب. ما تبعتي بياناتك هون.|كيف بتتبع طلبي|وين بلاقي كود التتبع|ضاع رمز الشحنة|بدي اعرف وين صار طلبي|كيف افحص حالة الطلب',
'Open Track my order. Enter the tracking code from your receipt, select the country code and use the same phone number as at checkout. Tap Show status. Check both entries if there’s no match. Lost the receipt? Contact us on WhatsApp. Keep these details out of chat.|how can I track my parcel|where is my tracking code|I lost my tracking number|how can I see my order status|where has my order got to',
'פתחי את עמוד המעקב והזיני את הקוד מהקבלה. בחרי קידומת מדינה והזיני את מספר הטלפון ששימש להזמנה. לחצי להצגת הסטטוס. אין התאמה? בדקי את שני הפרטים. אם הקבלה אבדה, פני אלינו בוואטסאפ. אל תשלחי פרטים כאן.|איך עוקבים אחרי חבילה|איפה הקוד למעקב|איבדתי את מספר המעקב|איך בודקים את מצב ההזמנה|איפה ההזמנה שלי');
add('ordering','ordering','',
'اختاري القطعة واللون والمقاس، وضيفيها للسلّة. عبّي معلومات التوصيل وراجعي المجموع مع الشحن، وبعدها أكّدي الطلب بنفسكِ واحفظي الإيصال.|كيف بطلب من هون|فهميني خطوات الشراء|شو اعمل بعد ما اختار الفستان|كيف بكمل الطلب من السلة|كيف اثبت طلبي',
'Choose the item, colour and size, then add it to your bag. Enter delivery details, check the total with shipping, confirm the order yourself and keep the receipt.|how do I order here|walk me through checkout|what do I do after choosing a dress|how do I finish my cart order|how can I confirm my purchase',
'בחרי פריט, צבע ומידה והוסיפי לסל. מלאי פרטי משלוח, בדקי את הסכום כולל המשלוח, אשרי בעצמך ושמרי את הקבלה.|איך מזמינים מכאן|מה שלבי הקנייה|מה עושים אחרי שבחרתי שמלה|איך מסיימים רכישה מהסל|איך מאשרים את ההזמנה');
const intros={
 ar:['','مرحبا','هلا والله','طيب','طب احكيلي','يا ريت تفهميني','لو سمحتي','بدي أسألك','بس استفسار','يعطيكي العافية'],
 en:['','hey','hi there','quick question','just wondering','can you tell me','one more thing','before I forget','okay so','mind explaining'],
 he:['','היי','שלום לך','רציתי לשאול','תגידי','אפשר לשאול','רק שאלה','אשמח לדעת','היי יש לי שאלה','עוד משהו קטן']
};
const endings={
 ar:['','ممكن توضحيلي','ممكن توضحولي أكتر','شو النظام بالزبط','بدي أتأكد منكم','شو المتبع عندكو','ممكن تحكيلي باختصار','شو الجواب الأكيد'],
 en:['','could you clarify','can you walk me through it','what’s the rule here','just want to make sure','how does it work at your shop','could you keep it short','can you confirm'],
 he:['','אפשר הסבר','איך זה עובד בדיוק','מה הכלל אצלכם','רוצה לוודא','מה מקובל אצלכם','אפשר בקצרה','תוכלי לאשר']
};
function *pairs(){
 for(const l of ['ar','en','he']){
  const mark=l==='ar'?'؟':'?';
  for(const t of topics.slice(1))for(const question of t.byLang[l].questions)
   for(const start of intros[l])for(const end of endings[l]){
    const q=(start?start+(l==='ar'?'، ':', '):'')+question+mark+(end?' '+end+mark:'');
    yield {l,id:t.id,q,text:t.byLang[l].text.trim()};
   }
 }
}
const indexes=new Map();
function exact(q,l,normalize){
 if(!indexes.has(l)){
  const map=new Map();
  for(const t of topics)for(const x of t.byLang[l].questions)map.set(normalize(x),t.id);
  const list=a=>a.filter(Boolean).map(normalize).sort((a,b)=>b.length-a.length);
  indexes.set(l,{map,prefix:list(intros[l]),suffix:list(endings[l])});
 }
 const {map,prefix,suffix}=indexes.get(l);
 const end=suffix.find(x=>q.endsWith(' '+x));
 if(end)q=q.slice(0,-end.length-1);
 if(map.has(q))return map.get(q);
 const pre=prefix.find(x=>q.startsWith(x+' '));
 if(pre)return map.get(q.slice(pre.length+1));
}
const swap=/بدل|تبديل|استبدال|بغيرها|exchange|swap|החלפ|להחליף|מחליפ/;
const back=/ارجاع|استرجاع|ترجيع|برجع|ارجع|رد البضاعه|return|refund|החזר|להחזיר/;
const pay=/دفع|ادفع|بدفع|احاسب|بحاسب|pay|charge|תשלום|לשלם|משלמ/;
const cost=/تكلف|بكلف|حق |بكم|رسوم|اجره|بلاش|شحن|توصيل|مين بدفع|fee|cost|free|shipping|משלוח|עולה|חינם/;
const time=/يوم|ساعه|اسبوع|مهله|يومين|امتي|متي|وقت|قديش معي|day|hour|week|deadline|how long|מתי|זמן|ימים|שבוע|שעות|יומיים/;
const tag=/تاغ|تيكت|ليبل|بطاقه السعر|لبستها|غسلت|\btags?\b|label|wore|washed|תווית|טיקט|לבשתי|כיבסתי/;
const fit=/ما (?:زبط|ناسب)|ضيق|واسع|اكبر|اصغر|مقاس تاني|مش مقاسي|wrong fit|too (?:big|small|tight)|doesn t fit|smaller|bigger|לא מתאים|קטן על|גדול על/;
function route(q,l,prior,key,normalize){
 const hit=exact(q,l,normalize);
 if(hit)return hit;
 if(/سياسات|سياسه (?:الموقع|المتجر|المحل|اسبوزا)|شروطكم|شروط المتجر|(?:site|shop|store) polic|your policies|terms and conditions|מדיניות (?:האתר|החנות)|תקנון/.test(q)&&!swap.test(q)&&!back.test(q)&&!pay.test(q)&&!/(شحن|التوصيل|خصوصيه|الغاء|shipping|privacy|cancel)/.test(q))return 'overview';
 const short=q.split(' ').length<=9;
 const previous=topics.find(t=>t.id===prior)?.key;
 const exchanging=swap.test(q)||key==='exchange';
 const returning=back.test(q)||key==='return';
 if(swap.test(q)&&back.test(q))return 'difference';
 if(/الغاء|الغي|كنسل|بلغي|cancel|ביטול|לבטל|מבטל/.test(q)||key==='cancel'||previous==='cancel'&&short&&/طلعت|انشحن|shipped|dispatch|יצא/.test(q))
  return /بعد.*(?:طلع|شحن)|طلعت|انشحن|بالطريق|مع المندوب|after .*ship|already shipped|after dispatch|in transit|אחרי|כבר יצא/.test(q)?'shipped':'cancel';
 if(/معاين|عاين|افتح.*(?:قبل|مندوب)|inspect|לבדוק.*תשלום/.test(q)||/اقيس قبل|اجرب قبل|قياس.*استلام|try .*on|למדוד/.test(q)||previous==='payment'&&short&&/اجرب|اقيس|بستني|מדידה/.test(q))
  return /اقيس|اجرب|قياس|البس|بستني|try .*on|fitting|למדוד|מדידה/.test(q)?'try':'inspect';
 if(/مش نفس اللون|لون غلط|غير اللي طلبت|wrong (?:item|colour|color)|לא מה שהזמנתי/.test(q))return 'wrong';
 if(/تحويل بنكي|فيزا|تقسيط|بالبطاقه|credit card|debit card|bank transfer|installment|instalment|אשראי|בתשלומים/.test(q))return 'card';
 if(/عربون|دفعة اولي|دفعه مسبقه|مقدما|deposit|upfront|advance payment|מקדמה/.test(q))return 'deposit';
 if(!returning&&/كاش|نقدي|نقدا|\bcash\b|מזומן/.test(q))return 'cash';
 if(/رد المصاري|فلوسي|مين بتحمل|refund|money back|החזר כספי/.test(q)||back.test(q)&&cost.test(q))return 'refund';
 if(/ما عجب|غيرت رايي|ما حبيت|don t like|changed my mind|לא אהבתי/.test(q))return 'mind';
 if(/عيب|خربان|تالف|ممزق|مقطوع|defect|damaged|faulty|פגום|פגם|קרוע/.test(q))return 'defect';
 if(short&&tag.test(q))return 'tags';
 if(exchanging||short&&previous==='exchange'&&(time.test(q)||/رسوم|بلاش|fee|free|חינם/.test(q))){
  if(cost.test(q)&&!time.test(q))return 'exchangeFee';
  return time.test(q)?'deadline':fit.test(q)?'fit':'exchange';
 }
 if(returning)return 'return';
 if(/تغيير العنوان|تعديل العنوان|غلطت.*عنوان|change.*address|שינוי כתובת/.test(q))return 'address';
 if(key==='delivery')return time.test(q)||/بتوصل|يوصل|arrive|יגיע/.test(q)?'timing':'fees';
 return ({payment:'pay',tracking:'track',privacy:'privacy',ordering:'ordering'})[key];
}
function resolve(q,l,state,key,normalize,settings,d,region){
 const id=route(q,l,state.policyId,key,normalize);
 const t=topics.find(x=>x.id===id);
 if(!t)return null;
 const live=settings.store_policies?.[l];
 const clauses=t.code.split('+').map(code=>code!=='08'&&Array.isArray(live)&&live.find(row=>String(row[0]).padStart(2,'0')===code)?.[2]);
 let text=t.byLang[l].text.trim();
 if(clauses.some(Boolean))text=clauses.filter(Boolean).join('\n');
 if(id==='overview'&&Array.isArray(live)&&live.length)text={ar:'شو بتحبّي تعرفي عن التبديل، الإرجاع، الدفع، التوصيل أو الإلغاء؟',en:'Which store policy can I help with?',he:'על איזה נושא תרצי לשאול?'}[l];
 if(id==='fees'||id==='timing'&&region){
  const areas=d.delivery_areas.filter(x=>x.price!=null&&(!region||x.area_name===region));
  if(areas.length)text+='\n'+areas.map(x=>(x['area_name_'+l]||x.area_name)+' · ₪'+x.price).join('\n');
 }
 if(id==='timing'&&!clauses.some(Boolean)){
  const estimate=settings[{ar:'delivery_time',he:'delivery_time_he',en:'delivery_time_en'}[l]];
  if(typeof estimate==='string'&&estimate)text+='\n'+estimate;
 }
 if(id==='track')text+='\nhttps://espoza-fashion.pages.dev/track/?lang='+l;
 return {text,id,key:t.key};
}
return {topics,pairs,resolve,exact};
})();
if(typeof module!=='undefined')module.exports=StorePolicies;

else globalThis.EspozaIntelligencePolicies=StorePolicies;
