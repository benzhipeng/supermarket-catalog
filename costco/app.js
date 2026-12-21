(() => {
  const {items, meta, depts} = window.COSTCO_DATA;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const num = n => n.toLocaleString('en-US');
  const money = n => '¥' + Number(n).toFixed(2);
  const date = ms => ms ? new Date(ms).toLocaleDateString('zh-CN',{month:'2-digit',day:'2-digit',timeZone:'Asia/Shanghai'}) : '—';
  const icons = {CN07:'popcorn',CN09:'wine',CN05:'snowflake',CN03:'croissant',CN11:'spray-can',CN08:'wheat',CN01:'apple',CN12:'pill',CN011:'beef',CN19:'monitor',CN13:'brush',CN21:'shopping-bag',CN23:'armchair',CN02:'fish',CN18:'baby',CN20:'paw-print',CN04:'cooking-pot',CN22:'gem',CN99:'boxes'};
  const categories = new Map(depts.filter(d => d.id !== 'SHOW').map(d => [d.id,d.name]));
  categories.set('CN011','肉禽蛋类');
  categories.set('CN01','蔬菜水果');
  const isShow = item => item.dept === 'SHOW';
  const byCode = new Map(items.map(item => [item.code,item]));
  const index = new Map(items.map(item => [item,[item.name,item.en,item.brand,item.spec,item.code,categories.get(item.dept),item.catName,item.promo,item.promoTag,item.content].join(' ').toLowerCase()]));
  const tabs = {all:'全部商品',promotion:'促销',new:'新品',show:'特惠路演'};
  let tab = 'all', dept = '', list = [], shown = 0;
  const store = () => $('stores').value;
  const stores = meta.stores;
  $('stores').add(new Option('全部门店',''));
  stores.forEach(s => $('stores').add(new Option(s.full,s.id)));
  $('meta').textContent = `开市客小程序及官网数据 · ${meta.updated} 更新 · 价格和库存以实际购买时为准`;

  function advertised(item) {
    const selected = stores.find(s => s.id === store());
    return item.tags?.includes('促销') && (!selected || !item.houses?.length || item.houses.some(h => h.name === selected.name));
  }
  function pricing(item) {
    const rows = store() ? [item.st[store()]] : Object.values(item.st);
    const prices = rows.filter(row => row?.[0] > 0);
    const available = prices.filter(row => row[2] && !item.legacy);
    const pool = available.length ? available : prices;
    if (!pool.length) return null;
    const [now,was] = pool.reduce((a,b) => b[0] < a[0] ? b : a);
    const save = Math.max(0,Math.round((was-now)*100)/100);
    return {now,was,save,vary:pool.some(r => r[0] !== now),stock:available.length,
      promo:prices.some(r => r[1]>r[0]) || advertised(item)};
  }
  function priceHTML(p) {
    return `<div class="price"><strong>${money(p.now)}</strong>${p.vary?'起':''}${p.save?`<del>${money(p.was)}</del>`:''}</div>`;
  }
  function schedule(item) {
    return [...(item.houses || [])].sort((a,b) => a.start-b.start);
  }
  function card({item:i,p}) {
    const show = isShow(i);
    const badge = p?.save ? `省 ¥${p.save}` : p?.promo || advertised(i) ? '促销' : i.tags?.includes('新品') ? '新品' : '';
    const house = show && schedule(i).find(h => !store() || h.name === stores.find(s=>s.id===store()).name);
    const status = show ? `${i.houses.length} 场排期` : i.legacy ? '库存待确认' : !p?.stock ? '暂时缺货' : store() ? '有货' : `${p.stock} 家门店有货`;
    return `<button class="card" data-code="${esc(i.code)}">
      <span class="photo"><img loading="lazy" decoding="async" src="${esc(i.main || i.thumb)}" alt="">${badge?`<span class="badge ${badge==='新品'?'':'sale'}">${badge}</span>`:''}</span>
      <span class="caption">${esc(show ? '特惠路演' : i.catName || categories.get(i.dept))}</span>
      <span class="title">${esc(i.name)}</span>
      ${p ? priceHTML(p) : `<div class="price">${house ? date(house.start)+' – '+date(house.end) : show ? '查看排期' : '价格待确认'}</div>`}
      <span class="status">${status}</span></button>`;
  }
  function more() {
    const batch = list.slice(shown,shown+48);
    $('grid').insertAdjacentHTML('beforeend',batch.map(card).join(''));
    shown += batch.length;
    $('more').hidden = shown >= list.length;
  }
  function navigation(counts, totals) {
    $('tabs').innerHTML = Object.keys(tabs).map(key => `<button data-tab="${key}" aria-pressed="${key===tab}">${tabs[key]}<small>${num(totals[key])}</small></button>`).join('');
    const options = [['','全部分类'],...Object.keys(icons).map(k => [k,categories.get(k)])];
    $('depts').innerHTML = options.map(([k,label]) => `<button data-dept="${k}" aria-pressed="${k===dept}"><svg><use href="icons.svg#${icons[k] || 'layout-grid'}"/></svg>${esc(label)}<small>${num(counts[k] || 0)}</small></button>`).join('');
    $('category').replaceChildren(...options.map(([k,label])=>new Option(label,k)));
    $('category').value = dept;
    $('category').parentElement.hidden = tab==='show';
    $('available').parentElement.hidden = tab==='show';
    $('sort').parentElement.hidden = tab==='show';
  }
  function render() {
    const focus = document.activeElement?.dataset;
    const q = $('q').value.toLowerCase().trim().split(/\s+/);
    const only = $('available').checked;
    const counts = {'':0}, totals = {all:0,promotion:0,new:0,show:0};
    list = [];
    for (const item of items) {
      if (store() && !item.st[store()] || !q.every(word=>index.get(item).includes(word))) continue;
      if (isShow(item)) {
        totals.show++;
        if (tab==='show') list.push({item});
        continue;
      }
      const p = pricing(item);
      if (only && !p?.stock) continue;
      const fresh = item.tags?.includes('新品');
      const promo = p?.promo ?? advertised(item);
      if (!dept || item.dept===dept) {
        totals.all++;
        if (promo) totals.promotion++;
        if (fresh) totals.new++;
      }
      if (tab==='promotion' && !promo || tab==='new' && !fresh) continue;
      counts['']++;
      counts[item.dept] = (counts[item.dept] || 0)+1;
      if (tab!=='show' && (!dept || item.dept===dept)) list.push({item,p});
    }
    const sort = $('sort').value;
    if (tab!=='show' && sort!=='default') list.sort(({p:a},{p:b}) => {
      if (!a || !b) return Number(!a)-Number(!b);
      if (sort==='save') return b.save-a.save;
      return (a.now-b.now)*(sort==='price-asc'?1:-1);
    });
    navigation(counts,totals);
    if (focus?.tab || focus?.dept!==undefined) document.querySelector(focus.tab ? `[data-tab="${tab}"]` : `[data-dept="${dept}"]`)?.focus({preventScroll:true});
    $('count').parentElement.hidden = !($('q').value || dept || store() || only || sort!=='default' || !list.length);
    $('count').textContent = [categories.get(dept),store() && $('stores').selectedOptions[0].text,`共 ${num(list.length)} ${tab==='show'?'项活动':'件商品'}`].filter(Boolean).join(' · ');
    $('empty').hidden = !!list.length;
    $('grid').replaceChildren();
    shown=0;
    more();
    window.scrollTo(0,0);
  }
  function detail(i) {
    const p = pricing(i);
    let html = `<div class="preview"><img src="${esc(i.main||i.thumb)}" alt=""></div><article>
      <div class="caption">${esc([...new Set([categories.get(i.dept),i.catName,i.brand,i.spec].filter(Boolean))].join(' / '))}</div>
      <h2 id="name">${esc(i.name)}</h2><div class="caption">${esc(i.en)}</div>`;
    if (!isShow(i)) {
      html += p ? priceHTML(p) : '<p>价格待确认</p>';
      if (i.unitPrice && i.unitType && (!store() || Object.values(i.st)[0][0] === p?.now)) html += `<div class="caption">参考单价 ${money(i.unitPrice)} / ${esc(({KG:'千克',EA:'个',LB:'磅'})[i.unitType]||i.unitType)}</div>`;
      html += `<p>商品码 ${esc(i.code)}</p><button class="primary" data-mini>去小程序购买</button>`;
      if (i.legacy) html += '<p>官网推荐商品，库存待确认。</p>';
      if (i.content || i.features) html += `<p>${esc(i.content)} ${esc(i.features)}</p>`;
      if (p) html += `<table><thead><tr><th>门店</th><th>售价</th><th>原价</th><th>库存</th></tr></thead><tbody>${stores.map(s=>{
        const r=i.st[s.id];
        return `<tr class="${store()===s.id?'current':''}"><td>${esc(s.name)}</td><td>${r?.[0]?money(r[0]):'—'}</td><td>${r && r[1]>r[0]?money(r[1]):'—'}</td><td>${!r||i.legacy?'—':r[2]?'有货':'缺货'}</td></tr>`;
      }).join('')}</tbody></table>`;
    } else if (i.content) html += `<p>${esc(i.content)}</p>`;
    if (i.houses?.length) html += `<table><thead><tr><th>门店排期</th><th>开始</th><th>结束</th></tr></thead><tbody>${schedule(i).map(h=>`<tr><td>${esc(h.name)}</td><td>${date(h.start)}</td><td>${date(h.end)}</td></tr>`).join('')}</tbody></table>`;
    $('detail-body').innerHTML=html+'</article>';
    $('detail-body').scrollTop=0;
    $('detail').showModal();
  }
  $('tabs').onclick = e => {
    const b=e.target.closest('button'); if (!b) return;
    tab=b.dataset.tab;
    if (tab==='show') { dept=''; $('available').checked=false; $('sort').value='default'; }
    render();
  };
  function choose(key) {dept=key; if(tab==='show') tab='all'; render();}
  $('depts').onclick=e=>{const b=e.target.closest('button'); if(b) choose(b.dataset.dept);};
  $('category').onchange=e=>choose(e.target.value);
  $('q').oninput=render;
  $('stores').onchange=$('sort').onchange=$('available').onchange=render;
  $('reset').onclick=()=>{tab='all'; dept=$('q').value=$('stores').value=''; $('available').checked=false; $('sort').value='default'; render();};
  $('grid').onclick=e=>{const b=e.target.closest('.card'); if(b) detail(byCode.get(b.dataset.code));};
  $('more').onclick=more;
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-mini]')) {
      $('target').textContent=$('detail').open?$('name').textContent:'';
      $('mini').showModal();
    }
    if(e.target.matches('dialog') || e.target.closest('.close')) e.target.closest('dialog').close();
  });
  render();
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry])=>{
    if (entry.isIntersecting && shown<list.length) more();
  },{rootMargin:'400px'}).observe($('more'));
})();
