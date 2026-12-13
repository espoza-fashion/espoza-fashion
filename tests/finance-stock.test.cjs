const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const c={setInterval(){}};
vm.runInNewContext(require('node:fs').readFileSync('admin/operations.js','utf8'),c);
test('profit uses net sales once, preserves cents, missing costs and losses',()=>{
 const d={days:[{report_day:'a'},{report_day:'b'}],net:100.10,costRows:[{day:'a',goods:95,shipping:4,other:.20}]};
 assert.equal(c.costTotals(d).profit,null);
 d.costRows.push({day:'b',goods:0,shipping:0,other:0});
 assert.equal(c.costTotals(d).profit,.9);
 d.net=40;
 assert.equal(c.costTotals(d).profit,-59.2);
 d.costRows[0].goods=null;
 assert.equal(c.costTotals(d),null);
});
test('low stock watch ignores initial stock, repeated counts and restocking',()=>{
 let prev=null;
 for(const [n,expected] of [[2,false],[2,false],[1,true],[2,false],[0,true],[0,false],[null,false],[1,true]]){
  const {current,changed}=c.stockChanges(prev,n===null?[]:[['p','50','a',n]]);
  assert.equal(changed,expected);prev=current;
 }
 assert.ok(c.stockChanges(prev,[['p','50','b',1]]).changed);
});
test('size report distinguishes five units, zero, unknown and unlisted, without adding colors twice',()=>{
 const item={name:'طقم',name_en:'Set',sku:'A1',stock:5,product_sizes:[{size:50,stock:5},{size:52,stock:0}]};
 const rows=c.sizeInventoryRows([item,{...item,archived_at:'2026-12-01'}],'SET','50');
 assert.equal(rows.length,1);
 assert.equal(rows[0].counts.get('50'),5);
 assert.equal(rows[0].counts.get('52'),0);
 assert.equal(rows[0].total,5);
 assert.equal(c.sizeInventoryRows([item],'','54').length,0);
 assert.equal(c.sizeInventoryRows([{...item,stock:null,product_sizes:[]}],'a1')[0].total,null);
});
