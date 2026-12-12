const queries={
 products:'id,name,name_en,name_he,price,old_price,description,description_en,description_he,size_chart,size_chart_he,editorial,sku,created_at,stock,category&active=eq.true&order=id',
 product_sizes:'product_id,size,stock&order=product_id,size',
 product_colors:'product_id,name,name_en,name_he&order=product_id,name',
 product_images:'product_id,image_url,sort_order&order=product_id,sort_order',
 product_variant_inventory:'product_id,size,color,stock&order=product_id,size,color',
 store_settings:'key,value&key=in.(store_policies,elara_faq,whatsapp,delivery_time,delivery_time_en,delivery_time_he,site_credit,facebook,instagram,tiktok,snapchat,site_content_ar,site_content_en,site_content_he)',
 delivery_areas:'area_name,area_name_ar,area_name_he,area_name_en,price&active=eq.true',
 coupons:'code,starts_at,ends_at,discount_type,discount_value,min_order,first_order_only,min_quantity,category_slugs,product_ids&active=eq.true&auto_apply=eq.true'
};
async function snapshot(){
 const {url,key}=globalThis.EspozaStoreConfig;
 const get=async table=>{
  const rows=[];
  for(let offset=0;offset<10000;offset+=500){
   const response=await fetch(url+'/rest/v1/'+table+'?select='+queries[table]+'&limit=500&offset='+offset,{headers:{apikey:key},cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw Error(table+' '+response.status);
   const batch=await response.json();
   rows.push(...batch);
   if(batch.length<500)return [table,rows];
  }
  throw Error('Catalog too large');
 };
 const result=Object.fromEntries(await Promise.all(Object.keys(queries).map(get)));
 return result;
}
if(typeof module!=='undefined')module.exports={snapshot,queries};

else globalThis.EspozaIntelligenceSnapshot=snapshot;
