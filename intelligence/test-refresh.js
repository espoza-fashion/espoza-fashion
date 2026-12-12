const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
let time=1,n=0,offline=false;
const context={location:{hostname:'example.com'},document:{getElementById:()=>null},Date:{now:()=>time},fetch:async()=>({json:async()=>({})}),snapshot:async()=>{if(offline)throw Error('offline');return ++n}};
vm.runInNewContext(fs.readFileSync('app.js','utf8'),context);
(async()=>{
 assert.equal(await context.refresh(),1);
 time+=59000;assert.equal(await context.refresh(),1);
 time+=1001;assert.equal(await context.refresh(),2);
 time+=61000;offline=true;await assert.rejects(context.refresh(),/offline/);
 offline=false;assert.equal(await context.refresh(),3);
 console.log('refresh and failure checks passed');
})();
