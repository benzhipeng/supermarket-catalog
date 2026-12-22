// Run with node scripts/build_daily.mjs after updating the four catalog snapshots.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const file = path => new URL('../'+path,import.meta.url);
const stores = [
  ['aldi','奥乐齐','鼓楼吾悦广场店','2606090000000009'],
  ['xiaoxiang','小象超市','南京鼓楼中山店'],
  ['costco','开市客','南京店 · 需会员','5575'],
  ['yonghui','永辉','云超商城 · 南京']
];
const fresh=/果蔬肉蛋|蔬菜豆制品|水果蔬菜|水果鲜花|时令水果/;
const meat=/肉蛋水产|肉禽蛋|肉禽水产|果蔬肉蛋|其他/;
const pantry=/粮油调味|粮油副食/;
const wash=/家清纸品|个护家清|纸品清洁/;
const rules = {
  '米面粮油': [
    ['大米',pantry,/大米|东北米|粳米|长粒香米|五常米/,/糯米|米粉|米饼|米线|粥|糙米|米油|米醋|拌饭|米浆/],
    ['挂面',pantry,/挂面/,/调料|拌面|方便/],['小麦粉',pantry,/小麦粉|面粉/,/预拌|米粉|淀粉|裹粉/],
    ...['菜籽油','花生油','玉米油','大豆油','葵花籽油'].map(k=>[k,pantry,new RegExp(k),/调和|礼盒|组合/,'升'])
  ],
  '肉蛋奶': [
    ['鸡蛋',meat,/鸡蛋/,/咸|熟食|卤|皮蛋|蛋液|蛋卷|蛋饺|蛋干|蛋黄酥/,'枚'],
    ['纯牛奶',/乳品|名酒水饮|酒水冲调/,/纯牛奶/,/水牛奶|羊奶|酸奶|奶粉|巧克力|奶酪|冰淇淋|调制乳/,'升'],
    ['五花肉',meat,/五花肉/,/片|卷|腌|烤|熟|咸|牛|羊|酱/],['猪肉丝',meat,/猪肉丝/,/腌|熟|酱/],
    ['鸡胸肉',meat,/鸡胸肉/,/即食|熟|腌|味|烤|煎|肠|沙拉/],['鸡翅中',meat,/鸡翅中/,/腌|味|烤|炸|卤|奥尔良/]
  ],
  '蔬菜豆制品': [
    ['番茄',fresh,/番茄|西红柿/,/小番茄|圣女|樱桃|草莓|水果|千禧|青番茄|番茄酱|番茄汁/],
    ['土豆',fresh,/土豆|马铃薯/,/丝|片|泥|条|粉|组合/],['大白菜',fresh,/大白菜/],['黄瓜',fresh,/黄瓜/,/水果|小黄瓜|腌|条|酱/],
    ['豆腐',fresh,/嫩豆腐|老豆腐|绢豆腐|木绵豆腐|内酯豆腐|汤用豆腐/],
    ...['胡萝卜','白萝卜','洋葱','西兰花','菠菜','生菜','青菜','娃娃菜','茄子','冬瓜','西葫芦','金针菇','香菇','玉米'].map(k=>[k,fresh,new RegExp(k),/组合|拼盘|沙拉|小炒|汁|丝|干|片|碎|粒|泥|粉|汤|馅|笋|玉米面|茄子煲|青菜仔/])
  ],
  '水果': ['苹果','香蕉','橙子','梨','柚子','猕猴桃','草莓','蓝莓','小番茄'].map(k=>[k,fresh,({橙子:/脐橙|冰糖橙|香橙|血橙|果冻橙/,猕猴桃:/猕猴桃|奇异果/,柚子:/蜜柚|沙田柚/})[k]||new RegExp(k),/汁|干|片|罐头|果切|礼盒|拼盘|梨瓜|凤梨|牛油果|牛油梨|苹果蕉|苹果梨|苹果枣|苹果柿|草莓番茄|梨膏|酱|饮料|香蕉牛奶/]),
  '调味日用': [
    ['生抽',pantry,/生抽/,/组合|套装/,'升'],['陈醋',pantry,/陈醋/,/组合/,'升'],['白砂糖',pantry,/白砂糖/,/零添加|不含/],['食盐',pantry,/食用盐|食盐|海盐|井盐|湖盐/,/酱|饼|调味|黑椒|苏打|蒜粉|燕麦|可可/],
    ['洗衣液',wash,/洗衣液/,/内衣|婴|儿童|凝珠|柔顺剂|组合|套装/,'公斤'],['洗洁精',wash,/洗洁精/,/组合|套装/,'公斤']
  ]
};
function quantity(name,unit) {
  const s=name.toLowerCase().replace(/\s/g,'').replace(/[×x＊]/g,'*').split(/单果|单个|单颗|单枚|每枚|每个|单只/)[0];
  if(/\d\s*[-~至–]\s*\d|\d+\*\d+\*\d|\d(?:kg|g|克|l|升)\*\d+[^\d]*\*\d/.test(s))return;
  if(unit==='枚'){
    const m=s.match(/(\d+)(枚|个)(?:\*(\d+))?/);
    return m && +m[1]*(+m[3]||1);
  }
  const liquid=unit==='升';
  const pattern=liquid? /(?:(\d+)\*)?(\d+(?:\.\d+)?)(ml|毫升|升|l)(?:\*(\d+))?/g : /(?:(\d+)\*)?(\d+(?:\.\d+)?)(kg|千克|公斤|斤|克|g)(?:\*(\d+))?/g;
  const matches=[...s.matchAll(pattern)];
  if(!matches.length || matches.slice(1).some(m=>s[m.index-1]!=='+'))return;
  let total=0;
  for(const [,before,n,u,after] of matches){
    const factor=/^(kg|千克|公斤|l|升)$/.test(u)?1000:u==='斤'?500:1;
    total+=Number(n)*factor*(Number(before)||1)*(Number(after)||1);
  }
  return total/(unit==='斤'?500:1000);
}
assert.equal(quantity('鲜鸡蛋30枚1.59kg','枚'),30);
assert.equal(quantity('纯牛奶250ml×12','升'),3);
assert.equal(quantity('菜籽油4L+400mL','升'),4.4);
assert.equal(quantity('土豆2.25kg 单个50g+','斤'),4.5);
assert.equal(quantity('牛肉2-3kg','斤'),undefined);
const groups=Object.entries(rules).flatMap(([category,rows])=>rows.map(([name,dept,match,exclude,unit='斤'])=>({category,name,dept,match,exclude,unit,items:[]})));
const sources=stores.map(([key,label,location,id],source)=>{
  const raw=readFileSync(file(key+'/data.js'),'utf8');
  const {meta,items}=JSON.parse(raw.slice(raw.indexOf('=' )+1).trim().replace(/;$/,''));
  if(id)assert(meta.stores.some(t=>t.id===id && (t.city==='南京'||t.name==='南京')));
  for(const i of items){
    const [price,,stock]=id?(i.st?.[id]||[]):[i.price,null,i.available];
    if(!stock||i.legacy||!(price>0))continue;
    const {name}=i;
    if(/组合|礼盒|套装|叶菜包|黑胡椒|研磨瓶|拼盘/.test(name))continue;
    const g=groups.find(g=>g.dept.test(i.deptName||i.dept)&&g.match.test(name)&&!g.exclude?.test(name));
    if(!g || (g.category==='水果' && /冷冻|速冻/.test(name)))continue;
    const qty=quantity(name,g.unit);
    if(!qty || (g.unit==='斤' && qty<0.15))continue;
    g.items.push({source,name,qty,price,image:i.thumb||i.image,id:String(i.mpId||i.skuId||i.code)});
  }
  return {key,label,location,date:meta.updated};
});
const daily=groups.filter(g=>new Set(g.items.map(i=>i.source)).size>1).map(({category,name,items,unit})=>({category,name,items,unit}));
assert(daily.length>=10);
writeFileSync(file('compare/daily.json'),JSON.stringify({sources,groups:daily}));
console.log(daily.length,daily.reduce((n,g)=>n+g.items.length,0));
for(const g of daily)console.log(g.name,g.items.sort((a,b)=>a.price/a.qty-b.price/b.qty).slice(0,2).map(i=>`${i.name} ${(i.price/i.qty).toFixed(2)}`).join(' | '));
