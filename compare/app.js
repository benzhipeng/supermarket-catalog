(() => {
  const D = window.COMPARE_DATA || {meta:{},groups:[],items:[]};
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const money = n => '¥' + Number(n).toFixed(2);
  const SRC = {costco:'开市客', aldi:'奥乐齐', xiaoxiang:'小象超市', yonghui:'永辉超市'};
  let state = {q:'', src:'', sort:'default'};
  const srcBadge = s => `<span class="tag ${s}">${SRC[s]}</span>`;

  function matchGroup(g, q){
    if(!q) return true;
    if(g.key.includes(q) || g.kw.includes(q)) return true;
    return (g.items||[]).some(i => i.name.toLowerCase().includes(q));
  }
  function render(){
    const q = state.q.trim().toLowerCase();
    let groups = D.groups.filter(g => matchGroup(g, q));
    if(state.src) groups = groups.filter(g => g.best && g.best[state.src]);
    if(state.sort === 'spread') groups = groups.slice().sort((a,b)=>b.spread-a.spread);
    else if(state.sort === 'count') groups = groups.slice().sort((a,b)=>b.count-a.count);
    $('meta').textContent = `共 ${D.meta.groups} 个相似食品组 · ${D.meta.totalItems.toLocaleString('en-US')} 个商品参与比价 · 更新于 ${D.meta.updated}`;
    if(!groups.length && !q){ $('groups').innerHTML=''; $('empty').hidden=false; $('itemSearch').innerHTML=''; return; }
    $('empty').hidden = groups.length > 0 || !!q;
    $('groups').innerHTML = groups.map(g => {
      const best = g.best || {};
      const ups = Object.values(best).map(b => b.unitPrice).filter(v => v != null);
      const minUp = ups.length ? Math.min(...ups) : null;
      const cards = ['costco','aldi','xiaoxiang','yonghui'].map(s => {
        const b = best[s];
        if(!b) return `<div class="best-item" style="opacity:.55"><span class="src ${s}">${SRC[s]}</span><div class="name">暂无匹配商品</div></div>`;
        const isLow = b.unitPrice != null && b.unitPrice === minUp;
        return `<div class="best-item ${isLow?'cheapest':''}">
          ${isLow?'<span class="low">单位价最低</span>':''}
          <span class="src ${s}">${SRC[s]}</span>
          <div class="name" title="${esc(b.name)}">${esc(b.name)}</div>
          <div class="price">${money(b.price)}<small>${esc(b.spec || '')}</small></div>
          <div class="unitp">${b.unitPrice != null ? money(b.unitPrice) + ' ' + esc(b.unitLabel) : '规格未知'}</div>
          <div class="store">${esc(b.store || '')} · ${esc(b.dept || '')}</div>
        </div>`;
      }).join('');
      const rows = (g.items||[]).slice(0,40).map(i => `<tr>
        <td>${srcBadge(i.src)}</td>
        <td>${esc(i.name)}</td>
        <td>${esc(i.dept||'')}</td>
        <td class="num">${money(i.price)}<br><span style="color:#637184">${esc(i.spec||'')}</span></td>
        <td class="num">${i.unitPrice != null ? money(i.unitPrice)+' '+esc(i.unitLabel) : '—'}</td>
      </tr>`).join('');
      return `<section class="group">
        <div class="ghead">
          <b>${esc(g.key)}</b>
          <span class="unit">${esc(g.unit||'')}</span>
          <span class="spread">最高相差 ${g.spread}%</span>
          <span class="cnt">${g.count} 个相似商品 · 覆盖 ${g.sources} 个来源</span>
        </div>
        <div class="best">${cards}</div>
        <details><summary class="expand">查看全部 ${g.count} 个相似商品（按单位价格从低到高）</summary>
          <table><thead><tr><th>来源</th><th>商品</th><th>分类</th><th>售价 / 规格</th><th>单位价格</th></tr></thead><tbody>${rows}</tbody></table>
        </details>
      </section>`;
    }).join('');

    // arbitrary item search
    if(q){
      const items = (D.items||[]).filter(i => i.name.toLowerCase().includes(q)).sort((a,b)=>{
        const x=a.unitPrice==null?1e9:a.unitPrice, y=b.unitPrice==null?1e9:b.unitPrice; return x-y;
      });
      if(items.length){
        const rows = items.slice(0,60).map(i => `<tr>
          <td>${srcBadge(i.src)}</td><td>${esc(i.name)}</td><td>${esc(i.dept||'')}</td>
          <td class="num">${money(i.price)}<br><span style="color:#637184">${esc(i.spec||'')}</span></td>
          <td class="num">${i.unitPrice != null ? money(i.unitPrice)+' '+esc(i.unitLabel) : '—'}</td>
        </tr>`).join('');
        $('itemSearch').innerHTML = `<section class="group" style="margin-top:14px">
          <div class="ghead"><b>“${esc(state.q)}” 相关商品</b><span class="cnt">${items.length} 个 · 按单位价格从低到高</span></div>
          <table><thead><tr><th>来源</th><th>商品</th><th>分类</th><th>售价 / 规格</th><th>单位价格</th></tr></thead><tbody>${rows}</tbody></table>
        </section>`;
      } else $('itemSearch').innerHTML = '';
    } else $('itemSearch').innerHTML = '';
  }

  $('q').addEventListener('input', e => { state.q = e.target.value; render(); });
  $('sort').addEventListener('change', e => { state.sort = e.target.value; render(); });
  $('srcs').addEventListener('click', e => {
    const b = e.target.closest('[data-src]'); if(!b) return;
    state.src = b.getAttribute('data-src');
    [...$('srcs').querySelectorAll('[data-src]')].forEach(x => x.setAttribute('aria-pressed', x === b));
    render();
  });
  $('foot').textContent = '单位价格按商品名称中的规格换算：重量商品统一为元/kg，饮品/液体统一为元/L，无重量规格的按元/件；开市客取 7 家门店最低价，奥乐齐取 146 家门店最低价，小象超市为南京鼓楼中山店价格（目前抓取到部分品类），永辉超市为永辉线上超市·云超商城（南京）价格（含 6 个食品大类）。规格和包装差异可能导致单位价格不完全可比，请结合商品名称与规格判断。';
  render();
})();
