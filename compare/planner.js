// Costs in cents, quantities in thousandths of the displayed unit.
function cheapestPacks(items, amount) {
  items=items.filter(i=>Number.isFinite(i.qty) && i.qty>=0.001 && Number.isFinite(i.price) && i.price>0);
  if (!items.length) return null;
  const target = Math.round(amount * 1000);
  const packs = items.map(item => ({item, size:Math.round(item.qty*1000), cost:Math.round(item.price*100)}));
  const memo = new Map();
  // Every choice reduces the remaining need. Break ties by surplus, then pack count.
  function fill(need) {
    if (need <= 0) return {cost:0, size:0, count:0};
    if (memo.has(need)) return memo.get(need);
    let best;
    for (const pack of packs) {
      const next = fill(need-pack.size);
      const cost = pack.cost+next.cost, size = pack.size+next.size, count = next.count+1;
      if (!best || cost<best.cost || (cost===best.cost && (size<best.size || (size===best.size && count<best.count)))) {
        best = {cost,size,count,item:pack.item,next};
      }
    }
    memo.set(need,best);
    return best;
  }
  const result = fill(target), lines = new Map();
  for (let node=result; node.item; node=node.next) lines.set(node.item,(lines.get(node.item)||0)+1);
  return {lines,cost:result.cost,extra:(result.size-target)/1000};
}

function planWeek(needs, stores, fee) {
  const options = stores.map(s=>[s]);
  stores.forEach((s,j)=>stores.slice(j+1).forEach(t=>options.push([s,t])));
  const plans = [];
  for (const ids of options) {
    const rows=[], missing=[], used=new Set();
    let cost=0;
    for (const [group,amount] of needs) {
      const pick=cheapestPacks(group.items.filter(i=>ids.includes(i.source)),amount);
      if (!pick) { missing.push(group.name); continue; }
      for (const item of pick.lines.keys()) used.add(item.source);
      cost+=pick.cost;
      rows.push({group,amount,...pick});
    }
    // Don't charge a second trip when every selected pack comes from the same store.
    if (ids.length===2 && used.size<2) continue;
    plans.push({ids,rows,missing,cost,total:cost+(ids.length===2?fee:0)});
  }
  return plans.sort((a,b)=>a.missing.length-b.missing.length || a.total-b.total || a.ids.length-b.ids.length);
}
if (typeof module !== 'undefined') module.exports={cheapestPacks,planWeek};
