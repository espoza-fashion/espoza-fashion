// Open synchronously from the user's click. No invoice data in URLs or browser storage.
window.openEspozaInvoice=async function(db,id,language,active){
 const win=window.open('/invoice/','_blank')
 if(!win)return false
 let ready
 const loaded=new Promise(resolve=>{ready=resolve})
 const listen=e=>{
  if(e.origin===location.origin&&e.source===win&&e.data==='invoice-ready')ready(true)
 }
 window.addEventListener('message',listen)
 const timer=setTimeout(()=>ready(false),8000)
 try{
  const {data,error}=await db.rpc('espoza_invoice',{p_order_id:id})
  if(!error&&data&&await loaded&&!win.closed&&active()){
   win.postMessage({invoice:data,language},location.origin)
   return true
  }
 }catch{/* Original receipts remain available during rollout. */}
 finally{clearTimeout(timer);window.removeEventListener('message',listen)}
 if(!win.closed)win.close()
 return false
}
