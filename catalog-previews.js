(function(){
  const repositoryFiles=new Set([
  "CDDB9175-C192-466A-A5F2-BAE98767E909.png",
  "03431a2b-ed8b-45db-8533-2765b0896f1f.jpeg",
  "0d60249c-784a-4aeb-9c1a-f0e00786b96d.jpeg",
  "10968618-b416-4abe-bf4d-65e80d4f2dc7.jpeg",
  "171db8cd-1a12-4055-a350-bf323ac8748e.jpeg",
  "1721952f-b2fb-47d4-812e-59d7d1f552d3.jpeg",
  "1d2e71eb-887f-4c5c-acfe-5844cacd3d80.jpeg",
  "21de8edf-b602-4102-98af-3daa451d782a.jpeg",
  "29ac75c5-42f9-41d6-9b7e-f067d1a90bd7.jpeg",
  "3294543a-5a41-4e3c-aa52-ae9a56166169.jpeg",
  "3802415a-fcc0-458d-a9b8-8a776d8b4468.jpeg",
  "43c0471b-d34b-4709-bcb6-2060f442bd51.jpeg",
  "452d0ae1-964c-4bf9-8893-56ad370240de.jpeg",
  "4abd7c1d-5c7c-4ea3-91a8-a5f367d42117.jpeg",
  "4eeb7b16-4dd3-40f1-b4fc-b47d2d1f8c2f.jpeg",
  "52b190e5-e6e2-43c4-bc0b-29bd4fff703d.jpeg",
  "60843747-a8a2-4f91-8a91-92e1e07d1755.jpeg",
  "62BBCC70-847F-407A-A8EB-3D6BC3B00561.png",
  "6420BB84-199C-4479-9A19-20D44772C5D3.png",
  "6fe7c5d2-e21d-4ccc-a5e5-4e81b850d394.jpeg",
  "7035804c-9be8-46cb-be3e-b7368f5021c4.jpeg",
  "76a94ecc-4a8a-4559-9f73-fdfb29b56a76.jpeg",
  "8791d719-9671-4744-8989-209a348e3e4f.jpeg",
  "96d63dcc-5bb1-41f5-afc0-12cc18a95987.jpeg",
  "B08EE5A6-A22B-4060-866C-30CA4B0D5A5B.jpeg",
  "CE736C47-5B25-4310-BDD1-41470F7ACF88.png",
  "IMG_3062.jpeg",
  "IMG_3065.jpeg",
  "IMG_3268.jpeg",
  "IMG_3331.jpeg",
  "IMG_3413.jpeg",
  "IMG_3414.jpeg",
  "a3611702-a408-42f4-b14b-8762c10ddde1.jpeg",
  "a5824a77-f846-495a-8b9b-f017e5db60b1.jpeg",
  "bba65b45-65ac-4bcf-9951-ccd0aee6b7e3.jpeg",
  "d25eb23c-800b-432b-95ea-d008c721c04c.jpeg",
  "d595d10e-d3e1-40b0-b32e-dae06ebc38d4.jpeg",
  "d5b1682e-b1af-43bd-a07c-4b10ec765d54.jpeg",
  "e8aea098-0346-4cb0-994d-fec2e8ba380c.jpeg",
  "efb60c11-651a-49cc-bca2-5c4673416142.jpeg",
  "f1cdadad-8329-4409-9e0f-6cafaac54118.jpeg",
  "f7b6f62a-31b3-4f3f-ae99-c198da51af0b.jpeg",
  "fcd71140-fe8b-4e20-82c2-15fa10856e17.jpeg"
]);
  const storagePreviews={
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/products/889122bb-7824-4484-bcb5-a57d33ebf7f2.jpeg": "889122bb-7824-4484-bcb5-a57d33ebf7f2.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/products/7d47ded5-cee5-4ef4-be06-fbb2bc30773b.jpeg": "7d47ded5-cee5-4ef4-be06-fbb2bc30773b.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791325626274-0-IMG_3868.jpeg": "p-5b8aaa1ee58e8ebeed.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791325627009-1-IMG_3865.jpeg": "p-f6dba9c99944dcdfda.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791326742898-0-IMG_3867.jpeg": "p-7957ba76254445afdf.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791326744164-1-IMG_3864.jpeg": "p-f771a705fe9940ac02.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791326863019-0-7ab5dd18-4891-4696-8a8b-1159c94cb15e.jpeg": "p-e56f4d0a55d1f39019.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791327095310-0-CDDB9175-C192-466A-A5F2-BAE98767E909.png": "p-7b659260d2a8894163.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791369304653-0-eee6b002-f140-461f-90e2-3d052d3fd5e9.jpeg": "p-d1edf9954bddd2715a.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791369305757-1-11af186d-4d81-42c6-9790-a7ed51918336.jpeg": "p-e17dad595a71f9719b.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791489237326-0-25a8684d-e240-4645-8ad2-13115240e748.jpeg": "p-cd89e3d3afb5af6f40.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791489237978-1-5f64d5a2-8c50-41ee-8e14-079ce0a59a64.jpeg": "p-f12abed0bd4988bb34.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1791489238341-2-adefc759-64ce-485c-8e13-2fcefa0cf343.jpeg": "p-506a71e9c94cc831bc.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/library/products/1793969298424-0-IMG_4218.jpeg": "p-e9a4522d9b25041f87.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/products/36f79c00-dffe-41d9-90a7-3ebed77f85f9/1789849125853-0-79bd6753-179f-4734-a3d3-804ee00ff1d6.jpeg": "p-6cdfe08a0adfd07fa2.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/products/36f79c00-dffe-41d9-90a7-3ebed77f85f9/1789849127914-1-35e96230-d07b-4e07-bce7-a7827193c45a.jpeg": "p-54cb7ac0e9f7acb583.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/products/4f203fc8-aea0-431d-b394-8dd1773ad4ff.jpeg": "p-73bb63d2bd56db9c8d.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/products/519d3700-c917-4e62-a207-a35018afc62d.jpeg": "p-bf6d745f670b9435c5.webp",
  "https://opqbcfxqtmyebxsafeea.supabase.co/storage/v1/object/public/product-images/products/d7166587-d16f-472c-8e5c-e1ba8173cab9.jpeg": "p-ac3a8523b86a067976.webp"
};

  function resolve(source, base){
    if(typeof source!=="string"||!source)return source;
    try{
      const root=new URL("./",base);
      const image=new URL(source,root);
      if(image.search||image.hash)return source;
      let filename=storagePreviews[image.href];
      if(!filename){
        const path=decodeURIComponent(image.pathname);
        const name=path.split("/").pop();
        const sameDirectory=new URL("./",image).href===root.href;
        const rawRepository=image.origin==="https://raw.githubusercontent.com"&&
          /^\/espoza-fashion\/espoza-fashion\/(?:refs\/heads\/)?main\/[^/]+$/i.test(path);
        if((sameDirectory||rawRepository)&&repositoryFiles.has(name))filename=name.replace(/\.[^.]+$/,".webp");
      }
      return filename?new URL("images/catalog-previews/"+encodeURIComponent(filename),root).href:source;
    }catch{return source;}
  }
  const slides=new Set([
    "79C51F28-701D-4767-B2A2-03ED51F5663B.png",
    "48305C0F-CD76-4B77-9D96-C6111E85F75E.png",
    "A85B3134-5035-43F8-9F98-266188B138E1.png"
  ]);
  function hero(source,base){
    try{
      const url=new URL(source,base);
      const name=url.pathname.split("/").pop();
      if(!slides.has(name)||url.search||url.hash)return null;
      const folder=new URL("./",url).href;
      if(folder!==new URL("./",base).href&&folder!=="https://espoza-fashion.github.io/espoza-fashion/")return null;
      const stem=new URL("images/hero/"+name.slice(0,-4),base).href;
      return {
        small:stem+"-960.webp",
        large:stem+".webp",
        original:new URL(name,base).href
      };
    }catch{return null;}
  }
  window.EspozaCatalogPreviews=Object.freeze({resolve,hero});
})();
