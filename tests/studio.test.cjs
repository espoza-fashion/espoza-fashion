const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const studio=vm.runInNewContext(fs.readFileSync('admin/studio.js','utf8')+'\nStudio');
test('delivered sales include only the chosen period and count all lines',()=>{
 const order={created_at:'2026-05-01',status:'completed',total:'19.35',items:[{product_id:'a',qty:2},{product_id:'a',qty:1}]};
 const s=studio.summary([order,{...order,status:'cancelled'},{...order,created_at:'2026-03-01'}],'2026-04-01','2026-06-01');
 assert.equal(s.count,2);assert.equal(s.completed,1);assert.equal(s.total,1935);assert.equal(s.units.get('a'),3);
});
test('forecast suppresses small samples and bounds inventory demand',()=>{
 assert.equal(studio.forecast(9,30),null);assert.equal(studio.forecast(10,7),null);
 const [low,high]=studio.forecast(30,30);assert(low>=0&&low<=7&&high>7);
});
test('scenario accounts for fractional prices and losses',()=>{
 assert.equal(studio.scenario(2.03,1.02,3,1.02),201);
 assert.equal(studio.scenario(3,5,4,2),-1000);
});
