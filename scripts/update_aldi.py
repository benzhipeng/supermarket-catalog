#!/usr/bin/env python3
import json, urllib.request, urllib.parse, time, pathlib, random, os, sys
ROOT=pathlib.Path(__file__).resolve().parent.parent
DATA=ROOT/'data'; SITE=ROOT/'aldi'
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI MiniProgramEnv/Mac MacWechat/WMPF MacWechat/3.8.7(0x13080712) UnifiedPCMacWechat(0xf2642164) XWEB/26380'
H={'P-System':'weChat','cryptoVersion':'621ed7c3d760780a3087f14f','Referer':'https://servicewechat.com/wxcc73ef38a41c951a/387/page-frame.html','Accept':'*/*','User-Agent':UA}
def log(m): print(time.strftime('%H:%M:%S'),m,flush=True)
def fetch(url):
    req=urllib.request.Request(url,headers=H)
    with urllib.request.urlopen(req,timeout=30) as r: return json.load(r)
def main():
    cat=json.load(open(DATA/'aldi_catalog.json'))
    meta=json.load(open(DATA/'aldi_store_meta.json'))
    max_stores=int(os.environ.get('ALDI_MAX_STORES','0') or 0) or len(meta)
    stores=meta[:max_stores]
    ids=[str(i['mpId']) for i in cat['items']]
    chunks=[ids[i:i+100] for i in range(0,len(ids),100)]
    stock={}
    for s in stores:
        sid=s['id']; m={}; ok=True
        for i,ch in enumerate(chunks):
            url=f'https://m.aldi.com.cn/api/realTime/getPriceStockVan?merchantId={sid}&modeType=1&mpIds='+urllib.parse.quote(','.join(ch))
            got=None
            for a in range(4):
                try:
                    got=fetch(url); break
                except Exception as e:
                    log(f'ERR {sid} chunk{i} {e}; sleep'); time.sleep(60+a*60)
            if got is None:
                ok=False; break
            m.update({str(x['mpId']):x for x in (got.get('data') or {}).get('plist') or []})
            time.sleep(1.0+random.random()*0.2)
        if ok:
            stock[sid]=m; log(f'store done {s["city"]} {s["name"]}')
        else:
            log(f'store failed, keep old data {s["city"]} {s["name"]}')
    for it in cat['items']:
        mid=str(it['mpId']); st=it.get('st') or {}
        for s in stores:
            sid=s['id']
            if sid not in stock: continue
            x=stock[sid].get(mid)
            if not x: continue
            price=x.get('availablePrice') or x.get('price')
            if price is None: continue
            orig=x.get('originalPrice') or x.get('highestPrice') or price
            if orig<price: orig=price
            st[sid]=[round(price,2),round(orig,2),1 if x.get('stockNum',0)>0 else 0,x.get('stockNum',0)]
        it['st']=st
    if max_stores>=len(meta):
        cat['meta']['updated']=time.strftime('%Y-%m-%d')
        cat['meta']['stores']=[{'id':s['id'],'name':cat['meta']['stores'][i]['name'] if i<len(cat['meta'].get('stores',[])) else s['name'],'city':s['city'],'district':s.get('district') or '','address':s.get('address') or '','ready':True} for i,s in enumerate(meta)]
    (DATA/'aldi_catalog.json').write_text(json.dumps(cat,ensure_ascii=False,separators=(',',':')))
    (SITE/'data.js').write_text('window.COSTCO_DATA = '+json.dumps(cat,ensure_ascii=False,separators=(',',':'))+';')
    (SITE/'data.json').write_text(json.dumps(cat,ensure_ascii=False,separators=(',',':')))
    log(f'ALDI update done stores={len(stock)}/{len(meta)} items={len(cat["items"])}')
if __name__=='__main__': main()
