(function(){
  function resolve(value, siteRoot, language){
    const target=String(value||"").trim();
    if(!target || /[\u0000-\u0020\u007f\\]/.test(target))return null;
    const root=new URL(siteRoot);
    if(/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(target)){
      const slug=target.toLowerCase().replace(/^winter_sets$/,"winter-sets");
      const collection=slug==="all"?"categories":slug;
      root.searchParams.set("collection",collection);
      if(language)root.searchParams.set("lang",language);
      return {href:root.href,collection};
    }
    if(!/^(?:https?:\/\/|[?#]|\.\/)/i.test(target))return null;
    try{
      const url=new URL(target,root);
      if(!["https:","http:"].includes(url.protocol)||url.username||url.password)return null;
      if(!/^https?:\/\//i.test(target)&&(url.origin!==root.origin||!url.pathname.startsWith(root.pathname)))return null;
      if(url.origin===root.origin&&url.pathname.startsWith(root.pathname)&&language&&!url.searchParams.has("lang")){
        url.searchParams.set("lang",language);
      }
      return {href:url.href};
    }catch{
      return null;
    }
  }
  window.EspozaSliderDestination=Object.freeze({resolve});
})();
