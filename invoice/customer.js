// Keep the saved receipt usable while the enhanced view loads. This frame is
// ephemeral: no order details or access tokens in its URL, storage or history.
(() => {
  let dispose;
  window.showCustomerInvoice = function(dialog, documentData, language, sendWhatsApp) {
    dispose?.();
    if (!documentData.tracking_code || !documentData.items?.length) return;
    const labels = {
      ar:["فاتورة الطلب","إغلاق الفاتورة","تفاصيل الطلب","واتساب"],
      en:["Order invoice","Close invoice","Order details","WhatsApp"],
      he:["חשבונית הזמנה","סגירת חשבונית","פרטי ההזמנה","וואטסאפ"]
    }[language];
    const panel=document.createElement("div");
    panel.className="invoice-panel";
    const bar=document.createElement("div");
    const frame=document.createElement("iframe");
    frame.title=labels[0];
    frame.src="/invoice/?view=order";
    frame.referrerPolicy="no-referrer";
    const button=(name,action)=>{
      const b=document.createElement("button");
      b.type="button";
      b.textContent=name;
      b.onclick=action;
      bar.appendChild(b);
      return b;
    };
    const close=button("×",()=>dialog.close());
    close.setAttribute("aria-label",labels[1]);
    button(labels[2],()=>{cleanup(); dialog.querySelector("#closeReceiptBtn")?.focus();});
    if(sendWhatsApp)button(labels[3],sendWhatsApp);
    panel.append(bar,frame);
    let sent=false;
    function receive(event) {
      if(event.source!==frame.contentWindow||event.origin!==location.origin||!dialog.open)return;
      if(event.data==="invoice-ready"&&!sent){
        sent=true;
        frame.contentWindow.postMessage({invoice:documentData,language},location.origin);
      } else if(event.data==="invoice-visible"&&sent){
        clearTimeout(timer);
        window.removeEventListener("message",receive);
        dialog.classList.add("has-invoice");
        dialog.scrollTop=0;
        close.focus({preventScroll:true});
      }
    }
    const timer=setTimeout(cleanup,15000);
    function cleanup(){
      clearTimeout(timer);
      window.removeEventListener("message",receive);
      dialog.removeEventListener("close",cleanup);
      window.removeEventListener("pagehide",cleanup);
      panel.remove();
      dialog.classList.remove("has-invoice");
      dispose=null;
    }
    dispose=cleanup;
    window.addEventListener("message",receive);
    window.addEventListener("pagehide",cleanup);
    dialog.addEventListener("close",cleanup);
    dialog.appendChild(panel);
  };
})();
