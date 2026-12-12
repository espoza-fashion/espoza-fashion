// Render the same localized fields as the open receipt. No order data leaves the device.
(() => {
 "use strict";
 const labels={
  ar:["تنزيل PDF","إيصال الطلب","تعذّر التنزيل. استخدمي زر الطباعة لحفظ الإيصال."],
  en:["Download PDF","Order receipt","Download failed. Use Print to save the receipt."],
  he:["הורדת PDF","אישור הזמנה","ההורדה נכשלה. ניתן לשמור באמצעות הדפסה."]
 };

 // Each page is a single JPEG XObject so the browser handles Arabic shaping and bidi.
 function pdf(pages){
  const parts=[],offsets=[0];
  let length=0;
  function add(data){parts.push(data);length+=data.length;}
  function object(id,body){
   offsets[id]=length;
   add(id+" 0 obj\n"+body+"\nendobj\n");
  }
  add("%PDF-1.4\n");
  object(1,"<< /Type /Catalog /Pages 2 0 R >>");
  object(2,"<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(3+3*i)+" 0 R").join(" ")+"] >>");
  pages.forEach((bytes,i)=>{
   const id=3+3*i;
   object(id,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im "+(id+2)+" 0 R >> >> /Contents "+(id+1)+" 0 R >>");
   const draw="q 595 0 0 842 0 0 cm /Im Do Q\n";
   object(id+1,"<< /Length "+draw.length+" >>\nstream\n"+draw+"endstream");
   offsets[id+2]=length;
   add((id+2)+" 0 obj\n<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+bytes.length+" >>\nstream\n");
   add(bytes);
   add("\nendstream\nendobj\n");
  });
  const xref=length;
  add("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");
  for(const offset of offsets.slice(1))add(String(offset).padStart(10,"0")+" 00000 n \n");
  add("trailer\n<< /Root 1 0 R /Size "+offsets.length+" >>\nstartxref\n"+xref+"\n%%EOF\n");
  return new Blob(parts,{type:"application/pdf"});
 }

 function receipt(root,language){
  const canvas=document.createElement("canvas");
  canvas.width=1190;
  canvas.height=1684;
  const ctx=canvas.getContext("2d"),pages=[],rtl=language!=="en";
  const wine="#641f34",ink="#311d25",cream="#f7eee9";
  const text=selector=>root.querySelector(selector).textContent.trim();
  const widths=[482,110,222,232];
  let y=0;
  function write(value,x,baseline,size=26,bold=false,color=ink,width=1046){
   ctx.font=(bold?"bold ":"")+size+"px Arial, sans-serif";
   ctx.fillStyle=color;
   ctx.direction=rtl&&!/^\+?[0-9][0-9 -]*$/.test(value)?"rtl":"ltr";
   ctx.textAlign=rtl?"right":"left";
   ctx.fillText(value,rtl?1190-x:x,baseline,width);
  }
  function band(color,height){
   ctx.fillStyle=color;
   ctx.fillRect(72,y,1046,height);
  }
  function start(){
   ctx.fillStyle="white";
   ctx.fillRect(0,0,1190,1684);
   write("ESPOZA   /   FASHION",72,94,34,true,wine);
   write(labels[language][1],72,149,36,true);
   write(String(pages.length+1),1040,94,23,false,wine);
   y=175;
   band(wine,4);
   y+=24;
  }
  function finish(){
   const data=canvas.toDataURL("image/jpeg",0.94);
   if(!data.startsWith("data:image/jpeg;"))throw Error("JPEG unavailable");
   pages.push(Uint8Array.from(atob(data.split(",")[1]),char=>char.charCodeAt(0)));
  }
  function space(height,items=false){
   if(y+height<=1610)return;
   finish();
   start();
   if(items)head();
  }
  function lines(value,width){
   ctx.font="26px Arial, sans-serif";
   const result=[];
   let line="";
   for(const word of value.trim().split(/\s+/)){
    const next=line?line+" "+word:word;
    if(ctx.measureText(next).width<=width){line=next;continue;}
    if(line)result.push(line);
    line="";
    for(const char of word){
     if(ctx.measureText(line+char).width>width){result.push(line);line="";}
     line+=char;
    }
   }
   return [...result,line];
  }
  function pair(label,value,strong=false){
   const rows=lines(value,735);
   space(Math.min(1200,rows.length*38+16));
   for(const [i,row] of rows.entries()){
    space(54);
    if(strong)band(cream,54);
    if(!i)write(label,88,y+36,25,true,wine,260);
    write(row,362,y+36,26,strong,ink,740);
    y+=38;
   }
   y+=16;
  }
  function columns(values,header=false){
   let x=86;
   values.forEach((value,i)=>{
    write(value,x,y+36,header?24:26,header,header?"white":ink,widths[i]-26);
    x+=widths[i];
   });
  }
  function head(){
   band(wine,55);
   columns(Array.from(root.querySelectorAll("thead th"),el=>el.textContent),true);
   y+=60;
  }
  start();
  if(root.dataset.historyReceipt==="true"){
   write(text(".receipt-success-heading p"),72,y+30,25,true,wine);
   y+=48;
  }
  const fields=selector=>Array.from(root.querySelectorAll(selector),row=>[row.querySelector("dt").textContent,row.querySelector("dd").textContent]);
  for(const [label,value] of fields(".receipt-meta > div"))pair(label,value);
  if(!root.querySelector("#receiptTracking").hidden)pair(text("#receiptTrackingLabel"),text("#receiptTrackingCode"),true);
  y+=24;
  space(220);
  head();
  for(const row of root.querySelectorAll("tbody tr")){
   const title=row.querySelector("th").firstChild.textContent;
   const options=row.querySelector("small").textContent;
   const rows=lines(title,450).concat(options?lines(options,450):[]);
   space(Math.min(1100,rows.length*38+26),true);
   columns(["",...Array.from(row.querySelectorAll("td"),el=>el.textContent)]);
   for(const line of rows){
    space(50,true);
    write(line,86,y+36,26,false,ink,454);
    y+=38;
   }
   y+=18;
   band("#e2d5cf",2);
   y+=8;
  }
  const totals=fields(".receipt-totals > div");
  space(totals.length*54+30);
  y+=18;
  totals.forEach(([label,value],i)=>pair(label,value,i===totals.length-1));
  finish();
  return pdf(pages);
 }

 window.EspozaReceiptPDF={setup(root,language){
  const button=root.querySelector("#downloadReceiptBtn");
  const status=root.querySelector("#receiptPdfStatus");
  button.textContent=labels[language][0];
  status.hidden=true;
  button.onclick=()=>{
   status.hidden=true;
   try{
    const link=document.createElement("a");
    const url=URL.createObjectURL(receipt(root,language));
    link.href=url;
    link.download="Espoza-receipt.pdf";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
   }catch(_){
    status.textContent=labels[language][2];
    status.hidden=false;
   }
  };
  button.hidden=false;
 }};
})();
