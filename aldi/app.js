(() => {
  const {items, meta, depts} = window.COSTCO_DATA;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const num = n => n.toLocaleString('en-US');
  const money = n => '¥' + Number(n).toFixed(2);
  const STORES = meta.stores || [];
  const icons = {'时令水果':'apple','蔬菜豆制品':'apple','肉蛋水产':'beef','冷冻产品':'snowflake','乳品烘焙':'croissant','奥家美食':'cooking-pot','酒饮冲调':'wine','休闲零食':'popcorn','粮油调味':'wheat','个护家清':'spray-can','宝藏尾货':'boxes','9.9专区':'shopping-bag','其他':'boxes'};
  const byId = new Map(items.map(i => [String(i.mpId), i]));
  const index = new Map(items.map(i => [String(i.mpId), [i.name, i.brand, i.code, i.dept, i.category, i.productSell, i.promo, (i.leaves||[]).join(' ')].join(' ').toLowerCase()]));
  const tabs = {all:'全部商品', promo:'优惠', new:'新品'};
  const CITIES = [...new Set(STORES.map(s => s.city || '其他'))];
  const READY = STORES.filter(s => s.ready !== false);
  let tab='all', dept='', city=CITIES.includes('南京') ? '南京' : (CITIES[0] || ''), wh='', list=[], shown=0;
  function storesInCity(c){ return STORES.filter(s => (s.city || '其他') === c); }
  function setCity(c, preferId){
    city = c;
    const list = storesInCity(c);
    const ready = list.filter(s => s.ready !== false);
    wh = (preferId && ready.some(s => s.id === preferId)) ? preferId : (ready[0] ? ready[0].id : '');
    $('cities').value = c;
    $('stores').replaceChildren(...list.map(s => { const o = new Option(s.name + (s.ready === false ? '（抓取中）' : ''), s.id); if (s.ready === false) o.disabled = true; return o; }));
    $('stores').value = wh;
  }
  $('cities').replaceChildren(...CITIES.map(c => new Option(c, c)));
  setCity(city, '2606090000000009');
  $('meta').textContent = `数据来自奥乐齐微信小程序 · 覆盖 ${CITIES.length} 城 ${STORES.length} 店（已就绪 ${READY.length} 店）· ${meta.updated} 更新 · 价格与库存以实际购买时为准`;
  const storeName = () => (STORES.find(s => s.id === wh) || {}).name || '';
  const cityName = () => city;
  function info(i) {
    const e = i.st && i.st[wh];
    if (!e || !(e[0] > 0)) return null;
    return {price: e[0], orig: e[1] > e[0] ? e[1] : e[0], inStock: e[2] === 1, stock: e[3] || 0};
  }
  const isPromo = i => { const p = info(i); return p ? p.orig > p.price : false; };
  const badgeOf = i => { const p = info(i); if (!p) return ''; const save = Math.round((p.orig - p.price) * 100) / 100; return save > 0 ? `省 ¥${save}` : i.promo ? i.promo : i.newProduct ? '新品' : ''; };
  const priceHTML = i => { const p = info(i); return p ? `<div class="price"><strong>${money(p.price)}</strong>${p.orig > p.price ? `<del>${money(p.orig)}</del>` : ''}</div>` : '<div class="price">暂无报价</div>'; };
  const card = i => {
    const p = info(i); const badge = badgeOf(i);
    return `<button class="card" data-id="${i.mpId}">
      <span class="photo"><img loading="lazy" decoding="async" src="${esc(i.image)}" alt="">${badge ? `<span class="badge ${isPromo(i) ? 'sale' : ''}">${esc(badge)}</span>` : ''}</span>
      <span class="caption">${esc(i.brand || i.dept)}</span>
      <span class="title">${esc(i.name)}</span>
      ${priceHTML(i)}
      <span class="status">${p ? (p.inStock ? '有货' + (p.stock > 0 ? ' · 库存 ' + p.stock : '') : '暂时缺货') : '本店无售'}${i.isSelfBrand ? ' · 自有品牌' : ''}</span></button>`;
  };
  function more() {
    const batch = list.slice(shown, shown + 48);
    $('grid').insertAdjacentHTML('beforeend', batch.map(card).join(''));
    shown += batch.length;
    $('more').hidden = shown >= list.length;
  }
  function navigation(counts, totals) {
    $('tabs').innerHTML = Object.keys(tabs).map(k => `<button data-tab="${k}" aria-pressed="${k===tab}">${tabs[k]}<small>${num(totals[k])}</small></button>`).join('');
    const options = [['','全部分类'], ...depts.map(d => [d.name, d.name])];
    $('depts').innerHTML = options.map(([k,label]) => `<button data-dept="${k}" aria-pressed="${k===dept}"><svg><use href="icons.svg#${icons[k] || 'layout-grid'}"/></svg>${esc(label)}<small>${num(counts[k] || 0)}</small></button>`).join('');
    $('category').replaceChildren(...options.map(([k,label]) => new Option(label, k)));
    $('category').value = dept;
  }
  function render() {
    if (!wh) {
      $('grid').replaceChildren(); $('empty').hidden = false; $('empty').textContent = '该城市门店价格库存正在抓取中，请稍后刷新或选择其他城市。';
      $('more').hidden = true; $('count').parentElement.hidden = true;
      return;
    }
    $('empty').textContent = '没有匹配的结果，请更换关键词或清除筛选。';
    const focus = document.activeElement?.dataset;
    const words = $('q').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const only = $('available').checked;
    const counts = {'': 0}, totals = {all:0, promo:0, new:0};
    list = [];
    for (const i of items) {
      const p = info(i);
      if (!p) continue;
      if (!words.every(w => index.get(String(i.mpId)).includes(w))) continue;
      if (only && !p.inStock) continue;
      totals.all++;
      if (isPromo(i)) totals.promo++;
      if (i.newProduct) totals.new++;
      if (tab === 'promo' && !isPromo(i)) continue;
      if (tab === 'new' && !i.newProduct) continue;
      counts['']++;
      counts[i.dept] = (counts[i.dept] || 0) + 1;
      if (!dept || i.dept === dept) list.push(i);
    }
    const sort = $('sort').value;
    if (sort === 'save') list.sort((a,b) => { const x=info(a), y=info(b); return (y.orig-y.price)-(x.orig-x.price); });
    else if (sort === 'price-asc') list.sort((a,b) => info(a).price - info(b).price);
    else if (sort === 'price-desc') list.sort((a,b) => info(b).price - info(a).price);
    navigation(counts, totals);
    if (focus?.tab || focus?.dept !== undefined) document.querySelector(focus.tab ? `[data-tab="${tab}"]` : `[data-dept="${dept}"]`)?.focus({preventScroll:true});
    $('count').parentElement.hidden = !($('q').value || dept || only || sort !== 'default' || !list.length);
    $('count').textContent = [cityName(), storeName(), dept, `共 ${num(list.length)} 件商品`].filter(Boolean).join(' · ');
    $('empty').hidden = !!list.length;
    $('grid').replaceChildren();
    shown = 0;
    more();
    window.scrollTo(0,0);
  }
  function detail(i) {
    const p = info(i);
    let html = `<div class="preview"><img src="${esc(i.image)}" alt=""></div><article>
      <div class="caption">${esc([i.dept, i.brand, i.tempZone, i.category].filter(Boolean).join(' / '))}</div>
      <h2 id="name">${esc(i.name)}</h2>`;
    html += priceHTML(i);
    if (i.productSell) html += `<p>${esc(i.productSell)}</p>`;
    if (p) html += `<p>${esc(storeName())} · ${p.inStock ? '有货' + (p.stock > 0 ? ' · 库存 ' + p.stock : '') : '暂时缺货'}</p>`;
    html += `<p>商品码 ${esc(i.code)}</p><button class="primary" data-mini>去小程序购买</button>`;
    if ((i.leaves||[]).length) html += `<p>所属分类：${esc(i.leaves.join('、'))}</p>`;
    html += `<p style="margin-top:16px">${esc(city)}门店价格与库存</p><table><thead><tr><th>门店</th><th>售价</th><th>原价</th><th>库存</th></tr></thead><tbody>`;
    for (const s of storesInCity(city)) {
      const e = i.st[s.id];
      if (!e) continue;
      html += `<tr class="${s.id === wh ? 'current' : ''}"><td>${esc(s.name)}</td><td>${money(e[0])}</td><td>${e[1] > e[0] ? money(e[1]) : '—'}</td><td>${e[2] === 1 ? '有货' : '缺货'}</td></tr>`;
    }
    html += '</tbody></table>';
    $('detail-body').innerHTML = html + '</article>';
    $('detail-body').scrollTop = 0;
    $('detail').showModal();
  }
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; render(); } };
  const choose = k => { dept = k; render(); };
  $('depts').onclick = e => { const b = e.target.closest('button'); if (b) choose(b.dataset.dept); };
  $('category').onchange = e => choose(e.target.value);
  $('cities').onchange = e => { setCity(e.target.value); render(); };
  $('stores').onchange = e => { wh = e.target.value; render(); };
  $('q').oninput = render;
  $('sort').onchange = $('available').onchange = render;
  $('reset').onclick = () => { tab='all'; dept = $('q').value = ''; $('available').checked = false; $('sort').value = 'default'; render(); };
  $('grid').onclick = e => { const b = e.target.closest('.card'); if (b) detail(byId.get(b.dataset.id)); };
  $('more').onclick = more;
  document.addEventListener('click', e => {
    if (e.target.closest('[data-mini]')) { $('target').textContent = $('detail').open ? $('name').textContent : ''; $('mini').showModal(); }
    if (e.target.matches('dialog') || e.target.closest('.close')) e.target.closest('dialog').close();
  });
  render();
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { if (entry.isIntersecting && shown < list.length) more(); }, {rootMargin:'400px'}).observe($('more'));
})();