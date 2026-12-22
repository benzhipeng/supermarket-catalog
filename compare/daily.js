const $ = id => document.getElementById(id);
const esc = text => String(text).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const money = value => '¥'+(Math.round(value*100+1e-8)/100).toFixed(2);
const key = i => i.source+'-'+i.id;
const aliases = {番茄:'西红柿',土豆:'马铃薯',猕猴桃:'奇异果',小麦粉:'面粉',五花肉:'猪肉',鸡蛋:'鲜蛋',纯牛奶:'牛乳',小番茄:'圣女果'};
const cart = new Map();
const products = new Map();
let sources,groups,category='全部';
const storageKey='nj-daily-cart-v1';
function offer(i,g,first){
  const unit=$('sort').value==='unit';
  const id=esc(key(i));
  return `<div class="offer ${first?'winner':''}">
    <img loading="lazy" src="${esc(i.image)}" alt="">
    <b class="seller">${esc(sources[i.source].label)}</b>
    <span class="name">${esc(i.name)}</span>
    <div class="prices"><span class="amount ${unit?'key':''}">${money(i.price/i.qty)}<small> / ${g.unit}</small></span>
    <span class="amount ${unit?'':'key'}">${money(i.price)}<small> / 包</small></span></div>
    <button class="add" data-add="${id}" aria-label="添加一包${esc(i.name)}">＋</button></div>`;
}
function render(){
  const q=$('q').value.trim().toLowerCase().split(/\s+/);
  const store=$('store').value;
  const value=$('sort').value==='unit'?i=>i.price/i.qty:i=>i.price;
  const exact=q.map(w=>groups.find(g=>g.name===w || aliases[g.name]===w));
  const blocks=[];
  for(const g of groups){
    if(category!=='全部' && g.category!==category)continue;
    const items=g.items.filter(i=>(!store || sources[i.source].key===store) && q.every((w,j)=>exact[j]?exact[j]===g:[g.name,aliases[g.name],g.category,i.name,sources[i.source].label].join(' ').toLowerCase().includes(w))).sort((a,b)=>value(a)-value(b)||a.price-b.price);
    if(!items.length)continue;
    const seen=new Set(),best=[],rest=[];
    for(const i of items){(seen.has(i.source)?rest:best).push(i);seen.add(i.source)}
    const label=best.length>1?`${sources[best[0].source].label} · ${$('sort').value==='unit'?'单价最低':'整包最低'}`:'仅一家有报价';
    blocks.push(`<section><div class="row"><h2>${esc(g.name)}<small>${items.length} 款</small></h2><span class="tag">${esc(label)}</span></div>
      ${best.map(i=>offer(i,g,best.length>1&&value(i)===value(best[0]))).join('')}
      ${rest.length?`<details><summary>其他 ${rest.length} 款</summary>${rest.map(i=>offer(i,g,false)).join('')}</details>`:''}</section>`);
  }
  $('status').textContent=blocks.length?`${blocks.length} 类 · 每家先列一款，按${$('sort').value==='unit'?'单价':'整包价格'}从低到高`:'没有匹配商品，试试其他关键词或超市。';
  if(store||category!=='全部'||$('q').value)$('status').insertAdjacentHTML('beforeend','<button id="reset">清除筛选</button>');
  $('list').innerHTML=blocks.join('');
  for(const b of $('cats').children)b.setAttribute('aria-pressed',b.textContent===category);
}
function updateCart(){
  let sum=0,count=0,html='';
  sources.forEach((s,idx)=>{
    let rows='',subtotal=0;
    for(const [id,n] of cart){
      const i=products.get(id);
      if(i.source!==idx)continue;
      subtotal+=Math.round(i.price*100)*n;
      count+=n;
      rows+=`<div class="line">${esc(i.name)}<div class="row"><span>${money(i.price)} / 包</span><div class="qty"><button data-minus="${esc(id)}" aria-label="减少一包">−</button>${n}<button data-add="${esc(id)}" aria-label="增加一包">＋</button></div></div></div>`;
    }
    sum+=subtotal;
    if(rows)html+=`<h3 class="row"><span>${esc(s.label)} · ${esc(s.location)}</span>${money(subtotal/100)}</h3>${rows}`;
  });
  $('basket').disabled=!count;
  $('basket').parentElement.hidden=!count;
  $('count').textContent=count+' 包';
  $('total').textContent=$('sum').textContent=money(sum/100);
  $('orders').innerHTML=html;
  if(!count)document.querySelector('dialog').close();
  try{localStorage.setItem(storageKey,JSON.stringify([...cart]))}catch{}
}
async function init(){
  const response=await fetch('daily.json');
  if(!response.ok)throw Error(response.status);
  ({sources,groups}=await response.json());
  const dates=[...new Set(sources.map(s=>s.date.slice(0,10)))].sort();
  $('dates').textContent=`${dates.join(' 至 ')} 快照 · 查看门店和计算方式`;
  sources.forEach(s=>{
    $('store').add(new Option(s.label,s.key));
    $('sources').insertAdjacentHTML('beforeend',`<div>${esc(s.label)} · ${esc(s.location)} · ${esc(s.date)}</div>`);
  });
  for(const g of groups)for(const i of g.items)products.set(key(i),i);
  try{for(const [id,n] of JSON.parse(localStorage.getItem(storageKey)||'[]'))if(products.has(id)&&Number.isSafeInteger(n)&&n>0)cart.set(id,n)}catch{}
  $('cats').innerHTML=['全部',...new Set(groups.map(g=>g.category))].map(c=>`<button>${esc(c)}</button>`).join('');
  $('cats').onclick=e=>{if(e.target.matches('button')){category=e.target.textContent;render()}};
  $('q').oninput=$('sort').onchange=$('store').onchange=render;
  $('status').onclick=e=>{if(e.target.id==='reset'){category='全部';$('store').value=$('q').value='';render()}};
  document.addEventListener('click',e=>{
    const {add,minus}=e.target.dataset;
    const id=add||minus;
    if(!products.has(id))return;
    const n=(cart.get(id)||0)+(add?1:-1);
    if(n>0)cart.set(id,n);else cart.delete(id);
    updateCart();
  });
  const dialog=document.querySelector('dialog');
  $('basket').onclick=()=>dialog.showModal();
  $('close').onclick=()=>dialog.close();
  updateCart();render();
  initWeekly({groups,sources,esc,addToCart(lines){
    for(const [item,n] of lines){
      const id=key(item);
      cart.set(id,(cart.get(id)||0)+n);
    }
    updateCart();
    dialog.showModal();
  }});
}
init().catch(error=>{console.error(error);$('dates').textContent='';$('status').innerHTML='暂时无法加载比价数据，<a href="./">重新加载</a>'});
