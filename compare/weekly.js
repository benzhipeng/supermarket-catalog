function initWeekly({groups,sources,esc,addToCart}) {
  const el=id=>document.getElementById(id);
  const currency=cents=>'¥'+(cents/100).toFixed(2);
  const sample={大米:2,鸡蛋:7,纯牛奶:1.5,五花肉:0.5,豆腐:0.7,番茄:1,土豆:1,西兰花:1,生菜:0.5,苹果:2,香蕉:1};
  const groupMap=new Map(groups.map(g=>[g.name,g]));
  const pref='nj-week-v1';
  let people=2, perPerson=new Map(Object.entries(sample).filter(([name])=>groupMap.has(name)));
  let choices=[], active;
  const stores=()=>Array.from(el('markets').querySelectorAll('[data-market]:checked'),b=>Number(b.dataset.market));
  const title=p=>p.ids.map(id=>sources[id].label).join(' + ');
  const quantity=(g,v)=>g.unit==='枚'?Math.ceil(v):Number(v.toFixed(3));
  const fee=()=>Math.round(Number(el('fee').value)*100);
  el('markets').innerHTML=sources.map((s,i)=>`<label><input type="checkbox" checked data-market="${i}">${esc(s.label)}</label>`).join('')+'<label><input type="checkbox" id="fast">排除标注非当日达的商品</label>';
  try {
    const saved=JSON.parse(localStorage.getItem(pref));
    if(saved && [1,2,3,4].includes(saved.people)) {
      perPerson=new Map(saved.needs.filter(([name,n])=>groupMap.has(name)&&Number.isFinite(n)&&n>0&&n<=200));
      people=saved.people;
      el('fee').value=saved.fee;
      el('fast').checked=saved.fast;
      el('markets').querySelectorAll('[data-market]').forEach(b=>b.checked=saved.stores.includes(+b.dataset.market));
    }
  } catch {}
  function editList(){
    el('people').innerHTML=[1,2,3,4].map(n=>`<button data-people="${n}" aria-pressed="${people===n}">${n} 人</button>`).join('');
    el('needs').innerHTML=[...perPerson].map(([name,n])=>{
      const g=groupMap.get(name);
      return `<div class="row"><label for="need${groups.indexOf(g)}">${esc(name)}</label><span><input type="number" id="need${groups.indexOf(g)}" data-need="${esc(name)}" value="${quantity(g,n*people)}" min="0" max="${g.unit==='枚'?200:50}" step="${g.unit==='枚'?1:0.001}" inputmode="decimal"> ${g.unit} <button data-remove="${esc(name)}" aria-label="移除${esc(name)}">移除</button></span></div>`;
    }).join('');
    el('extra').replaceChildren(new Option('＋ 添加品类',''),...groups.filter(g=>!perPerson.has(g.name)).map(g=>new Option(g.name,g.name)));
    calculate();
  }
  function calculate(){
    el('breakdown').replaceChildren();
    el('needTitle').textContent=`调整全家一周用量 · ${perPerson.size} 种`;
    const ids=stores(),fast=el('fast').checked;
    for(const input of el('weekly').querySelectorAll('input[type=number]')){
      if(!input.value || !input.validity.valid){
        el('plans').textContent=input.id==='fee'?'额外开销请填 0 至 999 元，最多两位小数。':'用量请填 0 至 50，鸡蛋可填 0 至 200 枚整数。';return;
      }
    }
    try{localStorage.setItem(pref,JSON.stringify({people,stores:ids,fast,fee:el('fee').value,needs:[...perPerson]}))}catch{}
    if(!ids.length || !perPerson.size){el('plans').textContent=ids.length?'请添加至少一种食材。':'请至少选择一家超市。';return}
    const needs=[...perPerson].map(([name,n])=>{
      const g=groupMap.get(name);
      return [fast?{...g,items:g.items.filter(i=>!i.name.includes('非当日达'))}:g,quantity(g,n*people)];
    });
    const plans=planWeek(needs,ids,fee());
    choices=plans.filter(p=>!p.missing.length);
    const single=choices.find(p=>p.ids.length===1),pair=choices.find(p=>p.ids.length===2);
    const missing=plans.filter(p=>p.ids.length===1&&p.missing.length);
    let message='';
    if(single&&pair){
      const delta=single.total-pair.total;
      message=`多去一家店${delta>0?'可省 '+currency(delta):delta<0?'反而多花 '+currency(-delta):'花费相同'}。`;
      if(single.cost>pair.cost){
        const changes=single.rows.map((r,j)=>({name:r.group.name,diff:r.cost-pair.rows[j].cost})).filter(r=>r.diff>0).sort((a,b)=>b.diff-a.diff);
        const top=changes[0];
        message+=`其中${esc(top.name)}少花 ${currency(top.diff)}。`;
        if(fee()>0)message+=`额外开销达到 ${currency(single.cost-pair.cost)} 时两种买法同价。`;
      }
    } else if(pair)message='所选超市中没有一家能单独买齐。';
    else if(single)message='一家就能买齐，分开买没有更便宜的组合。';
    else message='按当前报价，最多去两家店也买不齐。试试增加超市或调整品类。';
    const pick=p=>`<button class="plan" data-plan="${choices.indexOf(p)}"><span>${esc(title(p))}<small>${p.ids.length===1?'一家买齐':`两家合计 · 含额外开销 ${currency(fee())}`}</small></span><strong>${currency(p.total)}</strong></button>`;
    const others=choices.filter(p=>p!==single&&p!==pair);
    el('plans').innerHTML=`<section><h2>${people} 人一周采购预算</h2><p>${message}</p>
      ${[single,pair].filter(Boolean).map(pick).join('')}
      ${others.length?`<details><summary>其他可买齐的组合（${others.length}）</summary>${others.map(pick).join('')}</details>`:''}
      ${missing.length?`<details ${choices.length?'':'open'}><summary>门店缺少哪些报价</summary>${missing.map(p=>`<p>${esc(title(p))} 缺 ${esc(p.missing.join('、'))}</p>`).join('')}</details>`:''}</section>`;
    if(choices.length)show(0);
  }
  function show(index){
    active=choices[index];
    for(const b of el('plans').querySelectorAll('[data-plan]'))b.setAttribute('aria-pressed',Number(b.dataset.plan)===index);
    const byStore=active.ids.map(id=>{
      let subtotal=0,html='';
      for(const row of active.rows){
        for(const [i,n] of row.lines){
          if(i.source!==id)continue;
          const price=Math.round(i.price*100)*n;
          subtotal+=price;
          html+=`<div class="line"><div class="row"><b>${esc(row.group.name)} · ${n} 包</b><strong>${currency(price)}</strong></div>${esc(i.name)}<small>${currency(Math.round(i.price*100))} / 包 · 共 ${quantity(row.group,n*i.qty)} ${row.group.unit}</small></div>`;
        }
      }
      return `<h3 class="row"><span>${esc(sources[id].label)} · ${esc(sources[id].location)}</span>${currency(subtotal)}</h3>${html}`;
    }).join('');
    const surplus=active.rows.filter(r=>r.extra>0).map(r=>`${esc(r.group.name)} ${r.extra}${r.group.unit}`);
    el('breakdown').innerHTML=`<section><div class="row"><h2>采购明细</h2><span class="tag">人均 ${currency(active.total/people)}</span></div>
      <p>商品 ${currency(active.cost)}${active.ids.length===2?' ＋ 额外开销 '+currency(fee()):''} · 合计 ${currency(active.total)}</p>
      ${active.rows.some(r=>[...r.lines.keys()].some(i=>i.name.includes('非当日达')))?'<p>含非当日达商品，急用可在上方勾选排除。</p>':''}
      <p class="surplus">${surplus.length?'整包购买预计多出 '+surplus.join('、'):'按标注规格刚好买齐'}</p>
      <button id="addWeek">追加到购物清单 · ${currency(active.cost)}</button>
      ${byStore}</section>`;
    el('addWeek').onclick=e=>{
      addToCart(active.rows.flatMap(r=>[...r.lines]));
      e.currentTarget.disabled=true;
      e.currentTarget.textContent='已追加商品，额外开销另计';
    };
  }
  el('people').onclick=e=>{if(e.target.dataset.people){people=Number(e.target.dataset.people);editList()}};
  el('extra').onchange=e=>{if(e.target.value){perPerson.set(e.target.value,1);editList()}};
  el('needs').oninput=e=>{
    if(e.target.value && +e.target.value===0){
      el('breakdown').replaceChildren();
      el('plans').textContent='用量为 0，移开焦点后移除此项。';
      return;
    }
    if(!e.target.value||!e.target.validity.valid){calculate();return}
    perPerson.set(e.target.dataset.need,Number(e.target.value)/people);calculate();
  };
  el('needs').onchange=e=>{
    const input=e.target;
    if(input.value && +input.value===0){perPerson.delete(input.dataset.need);editList()}
  };
  el('needs').onclick=e=>{if(perPerson.delete(e.target.dataset.remove))editList()};
  el('restore').onclick=()=>{perPerson=new Map(Object.entries(sample).filter(([name])=>groupMap.has(name)));editList()};
  el('markets').onchange=calculate;
  el('fee').oninput=calculate;
  el('plans').onclick=e=>{const b=e.target.closest('[data-plan]');if(b)show(Number(b.dataset.plan))};
  function mode(){
    const weekly=location.hash==='#week';
    el('weekly').hidden=!weekly;
    el('singleView').hidden=weekly;
    el('family').setAttribute('aria-pressed',weekly);
    el('single').setAttribute('aria-pressed',!weekly);
    el('modes').parentElement.querySelector('p').textContent=weekly?'按整包算预算，看看多跑一家店值不值。':'看单价选划算的，按整包算要花的钱。';
    if(weekly)editList();
  }
  el('family').onclick=()=>location.hash='week';
  el('single').onclick=()=>location.hash='daily';
  window.addEventListener('hashchange',mode);
  mode();
}
