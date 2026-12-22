const assert=require('node:assert/strict');
const {cheapestPacks,planWeek}=require('../compare/planner.js');
const pack=(qty,price,source=0)=>({qty,price,source});
const a=pack(0.3,2),b=pack(0.7,4);
const mixed=cheapestPacks([a,b],1);
assert.equal(mixed.cost,600);
assert.equal(mixed.extra,0);
assert.equal(mixed.lines.size,2);
assert.equal(cheapestPacks([pack(0,1)],1),null);
assert.equal(cheapestPacks([pack(10,8.9)],14).extra,6);
assert.equal(cheapestPacks([pack(30,19.88),pack(10,8.9)],14).cost,1780);
const needs=[
  [{name:'鸡蛋',items:[pack(10,10),pack(10,8,1)]},10],
  [{name:'大米',items:[pack(5,20)]},5]
];
assert.deepEqual(planWeek(needs,[0,1],199)[0].ids,[0,1]);
assert.deepEqual(planWeek(needs,[0,1],200)[0].ids,[0]);
assert.deepEqual(planWeek(needs,[1],0)[0].missing,['大米']);
const {groups,sources}=require('../compare/daily.json');
for(const g of groups){
  const p=cheapestPacks(g.items,4);
  assert(p);
  assert.equal([...p.lines].reduce((n,[i,count])=>n+Math.round(i.qty*1000)*count,0),4000+Math.round(p.extra*1000));
  assert.equal([...p.lines].reduce((n,[i,count])=>n+Math.round(i.price*100)*count,0),p.cost);
  for(const i of p.lines.keys())assert(sources[i.source]);
}
console.log('Passed planner checks for',groups.length,'categories');
