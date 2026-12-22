(() => {
  const {items, meta, depts} = window.COSTCO_DATA;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const num = n => n.toLocaleString('en-US');
  const money = n => '¥' + Number(n).toFixed(2);
  const icons = {'水果鲜花':'apple','蔬菜豆制品':'apple','肉禽蛋':'beef','海鲜水产':'fish','乳品烘焙':'croissant','熟食快手菜':'cooking-pot','冻品面点':'snowflake','酒水饮料':'wine','休闲零食':'popcorn','粮油调味':'wheat','日用清洁':'spray-can','个护美妆':'spray-can','营养早餐':'croissant','烧烤':'cooking-pot','纸品湿巾':'boxes','方便速食':'cooking-pot','宠物用品':'paw-print','小象花坊':'apple'};
  const byId = new Map(items.map(i => [String(i.skuId), i]));
  const index = new Map(items.map(i => [String(i.skuId), [i.name, i.dept, i.label, i.skuId, i.unit].join(' ').toLowerCase()]));
  const tabs = {all:'全部商品', promo:'优惠', new:'新品'};
  let tab='all', dept='', list=[], shown=0;
  $('meta').textContent = `数据来自永辉线上超市微信小程序（${meta.store} · 支持最快60分钟送达 · 营业 00:00-23:30）· ${meta.updated} 更新 · 价格与库存以实际购买时为准`;
  const isPromo = i => i.save > 0;
  const badgeOf = i => i.save > 0 ? `省 ¥${i.save}` : i.newProduct ? '新品' : '';
  const priceHTML = i => `<div class="price"><strong>${money(i.price)}</strong>${i.orig > i.price ? `<del>${money(i.orig)}</del>` : ''}</div>`;
  const card = i => {
    const badge = badgeOf(i);
    return `<button class="card" data-id="${i.skuId}">
      <span class="photo"><img loading="lazy" decoding="async" src="${esc(i.image)}" alt="">${badge ? `<span class="badge ${i.save > 0 ? 'sale' : ''}">${esc(badge)}</span>` : ''}</span>
      <span class="caption">${esc(i.dept)}</span>
      <span class="title">${esc(i.name)}</span>
      ${priceHTML(i)}
      <span class="status">${i.available ? '有货' : '暂时缺货'}${i.memberPrice ? ' · 会员价 ' + money(i.memberPrice) : ''}</span></button>`;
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
    const focus = document.activeElement?.dataset;
    const words = $('q').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const only = $('available').checked;
    const counts = {'': 0}, totals = {all:0, promo:0, new:0};
    list = [];
    for (const i of items) {
      if (!words.every(w => index.get(String(i.skuId)).includes(w))) continue;
      if (only && !i.available) continue;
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
    if (sort === 'save') list.sort((a,b) => b.save - a.save);
    else if (sort === 'price-asc') list.sort((a,b) => a.price - b.price);
    else if (sort === 'price-desc') list.sort((a,b) => b.price - a.price);
    navigation(counts, totals);
    if (focus?.tab || focus?.dept !== undefined) document.querySelector(focus.tab ? `[data-tab="${tab}"]` : `[data-dept="${dept}"]`)?.focus({preventScroll:true});
    $('count').parentElement.hidden = !($('q').value || dept || only || sort !== 'default' || !list.length);
    $('count').textContent = [dept, `共 ${num(list.length)} 件商品`].filter(Boolean).join(' · ');
    $('empty').hidden = !!list.length;
    $('grid').replaceChildren();
    shown = 0;
    more();
    window.scrollTo(0,0);
  }
  function detail(i) {
    let html = `<div class="preview"><img src="${esc(i.image)}" alt=""></div><article>
      <div class="caption">${esc([i.dept, i.unit ? '按' + i.unit : ''].filter(Boolean).join(' / '))}</div>
      <h2 id="name">${esc(i.name)}</h2>`;
    html += priceHTML(i);
    if (i.memberPrice) html += `<p>会员价 ${money(i.memberPrice)}</p>`;
    if (i.label) html += `<p>${esc(i.label.split(',').join(' · '))}</p>`;
    html += `<p>商品编号 ${esc(i.skuId)} · ${i.available ? '有货' : '暂时缺货'}</p>`;
    html += `<p>${esc(meta.store)}</p><button class="primary" data-mini>去小程序购买</button>`;
    $('detail-body').innerHTML = html + '</article>';
    $('detail-body').scrollTop = 0;
    $('detail').showModal();
  }
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; render(); } };
  const choose = k => { dept = k; render(); };
  $('depts').onclick = e => { const b = e.target.closest('button'); if (b) choose(b.dataset.dept); };
  $('category').onchange = e => choose(e.target.value);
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
