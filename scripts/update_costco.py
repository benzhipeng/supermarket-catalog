#!/usr/bin/env python3
import json, pathlib, re, collections, urllib.request, time, concurrent.futures
ROOT=pathlib.Path(__file__).resolve().parent.parent; SITE=ROOT/'costco'
STORES=[('5557','上海闵行','上海闵行店'),('5564','苏州','苏州店'),('5559','上海浦东','上海浦东店'),
        ('5573','宁波','宁波店'),('5567','杭州','杭州店'),('5571','深圳','深圳店'),('5575','南京','南京店')]
NAME2WH={i[1]:i[0] for i in STORES}
SEARCH='https://search-prodcn.costco.com.cn/api/v1/sites/china/search'
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI MiniProgramEnv/Mac MacWechat/WMPF MacWechat/3.8.7(0x13080712) UnifiedPCMacWechat(0xf2642164) XWEB/26380'
SH={'content-type':'application/json','locale':'zh_CN','client_id':'MPCN','searchResultProvider':'ALIBABA',
    'origin':'https://servicewechat.com','referer':'https://servicewechat.com/wx9d7433283b660f08/41/page-frame.html','user-agent':UA}
DELIV=['SAME_DAY_DELIVERY','HALF_DAY_DELIVERY','BIG_BULKY_DELIVERY','HIGH_VALUE_DELIVERY']
def log(m): print(time.strftime('%H:%M:%S'),m,flush=True)
def get_json(url,headers=None):
    req=urllib.request.Request(url,headers=headers or {'User-Agent':'Mozilla/5.0','locale':'zh_CN'})
    with urllib.request.urlopen(req,timeout=30) as r: return json.load(r)
def post(body,tries=3):
    for i in range(tries):
        try:
            req=urllib.request.Request(SEARCH,data=json.dumps(body).encode(),headers=SH)
            with urllib.request.urlopen(req,timeout=45) as r: return json.load(r)
        except Exception:
            if i==tries-1: raise
            time.sleep(1+i)
def main():
    # live category metadata
    try:
        cat=get_json('https://occ.costco.com.cn/rest/v2/china/catalogs')
        online=[v for v in cat['catalogs'][0]['catalogVersions'] if v['id']=='Online'][0]['categories']
        catNames={c['id']:c['name'] for c in online if c.get('name')}
    except Exception as e:
        log('catalog fetch failed, fallback '+str(e)); catNames={}
    try:
        rc=get_json('https://cms.costco.com.cn/api/remote-config?populate=deep')
        cmscats=[f for f in rc['data']['attributes']['FeatureFlag'] if f['flagKey']=='productCategories'][0]['flagValue']
    except Exception as e:
        log('remote-config fetch failed, fallback '+str(e)); cmscats=[]
    parent={}; cmsName={}
    for c in cmscats:
        cmsName[c['id']]=c['name']
        for s in c.get('subCategories') or []: parent[s['id']]=c['id']; cmsName[s['id']]=s['name']
    for k,v in cmsName.items(): catNames.setdefault(k,v)
    DEPT={'CN01':'果蔬肉蛋','CN02':'海鲜水产','CN03':'乳品烘焙','CN04':'餐饮熟食','CN05':'速食冻品','CN06':'预制菜面点','CN07':'休闲零食','CN08':'粮油调味','CN09':'名酒水饮','CN10':'家居百货','CN11':'个护美妆','CN12':'营养保健','CN13':'家清纸品','CN14':'自有品牌','CN18':'母婴玩具','CN19':'家电数码','CN20':'宠物用品','CN21':'日用百货','CN22':'黄金珠宝','CN23':'家居生活'}
    for k in DEPT:
        if catNames.get(k): DEPT[k]=catNames[k]
    SKIP={'halfday','sameday','brands','NewArrival','Decal_Hotbuy_241206','highvalue','bigbulky','dropship'}
    def dept_of(code):
        if code in parent: return parent[code]
        if code in DEPT: return code
        m=re.match(r'CN(\d\d)',code)
        if m and ('CN'+m.group(1)) in DEPT: return 'CN'+m.group(1)
        if code=='CN1608': return 'CN20'
        if code=='CN1613': return 'CN22'
        if code in ('CN1602','CN1603','CN1607'): return 'CN23'
        if code in ('CN1604','CN1612','CN1610','CN1901','CN1902'): return 'CN19'
        if code=='CN1611': return 'CN18'
        if code in ('CN1601','CN1609','CN1614','CN1615','CN1616','CN1617','CN1620','CN1621'): return 'CN21'
        return None
    MARKETING=('CN15','CN01113','CN01114','CN01115')
    def classify(p):
        keys=[a['key'] for a in (p.get('addToCartFromPLPCategories') or [])]
        cn=[k for k in keys if k.startswith('CN') and (k in catNames or k in DEPT)]
        cands=[]
        for k in cn:
            if any(k.startswith(m) for m in MARKETING): continue
            d=dept_of(k)
            if not d: continue
            if k in parent and parent[k]!='CN14': pri=0
            elif k in DEPT and k!='CN14': pri=1
            elif d!='CN14': pri=2
            else: pri=3
            cands.append((pri,k!=d,-len(k),k,d))
        if cands:
            cands.sort(); _,_,_,code,dept=cands[0]
            leaf=catNames.get(code) or DEPT.get(dept) or ''
            if code==dept: leaf=DEPT.get(dept,'')
            return dept,DEPT.get(dept,'其他'),code,leaf
        return 'CN99','其他','',''
    def brand_of(p):
        keys=[a['key'] for a in (p.get('addToCartFromPLPCategories') or [])]
        for k in keys:
            if not k.startswith('CN') and k not in SKIP and k!='科克兰': return k
        return '科克兰' if '科克兰' in keys else ''
    # discover totals
    totals={}
    for wh,name,full in STORES:
        d=post({'query':'','category':'','pageSize':1,'offset':0,'deliveryOptions':DELIV,'orderBy':'','searchMode':'page','warehouseId':wh,'env':'prodcn'})
        totals[wh]=d['searchResult']['pagination']['totalResults']
    log('totals '+str(totals))
    jobs=[(wh,p) for wh,t in totals.items() for p in range((t+199)//200)]
    def fetch_page(job):
        wh,page=job
        body={'query':'','category':'','pageSize':200,'offset':page,'deliveryOptions':DELIV,'orderBy':'','searchMode':'page','warehouseId':wh,'env':'prodcn'}
        for a in range(3):
            try: return wh,page,post(body)
            except Exception:
                if a==2: raise
                time.sleep(1+a)
    per={wh:{} for wh,_,_ in STORES}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for wh,page,d in ex.map(fetch_page,jobs):
            for p in d['searchResult']['results']: per[wh][p['code']]=p
    codes=sorted(set().union(*[set(m) for m in per.values()]), key=lambda c:(-int(c) if c.isdigit() else 0,c))
    items=[]
    for code in codes:
        rep=next(per[wh][code] for wh,_,_ in STORES if code in per[wh])
        dept,deptName,leaf,leafName=classify(rep)
        st={}
        for wh,name,full in STORES:
            p=per[wh].get(code)
            if not p: continue
            price=p['price']['value'] if p.get('price') else None
            base=p['basePrice']['value'] if p.get('basePrice') else None
            if price is None: continue
            if base is None or base<price: base=price
            st[wh]=[round(price,2),round(base,2),1 if (p.get('stock') or {}).get('stockLevelStatus')=='inStock' else 0]
        if not st: continue
        imgs={im.get('format'):im['url'] for im in (rep.get('images') or []) if im.get('imageType')=='PRIMARY'}
        def online(u): return ('https://occ.costco.com.cn'+u) if u else ''
        items.append({'code':code,'name':rep.get('name') or '','en':rep.get('englishName') or '','brand':brand_of(rep),
            'dept':dept,'deptName':deptName,'cat':leaf,'catName':leafName,'st':st,
            'thumb':online(imgs.get('thumbnail') or imgs.get('product')),'main':online(imgs.get('product') or imgs.get('thumbnail')),
            'unitPrice':(rep.get('pricePerUnit') or {}).get('value'),'unitType':rep.get('unitType') or '',
            'url':rep.get('url') or '','desc':rep.get('summary') or ''})
    # merge legacy H5 marketing data
    old=json.load(open(ROOT/'data'/'costco_all.json'))
    by_code={it['code']:it for it in items}; unmatched=[]
    def fnum(v):
        if v is None: return None
        try: return float(str(v).replace(',','').strip())
        except: return None
    for o in old:
        c=str(o.get('productCode') or ''); rl=o.get('raw_list') or {}; dt=o.get('detail') or {}
        if o['type']=='special-show': unmatched.append(o); continue
        it=by_code.get(c)
        if it:
            it.setdefault('tags',[])
            if o['type']=='promotion':
                if '促销' not in it['tags']: it['tags'].append('促销')
                it['promo']=rl.get('promotionType') or rl.get('promotionContent') or ''
                it['promoTag']=rl.get('promotionTag') or ''
                orig=fnum(rl.get('originalPrice'))
                if orig and orig>0 and not it.get('orig'): it['orig']=orig
            elif o['type']=='new':
                if '新品' not in it['tags']: it['tags'].append('新品')
            if rl.get('content'): it['content']=rl['content']
            if rl.get('productFeatures'): it['features']=rl['productFeatures']
            houses=[]
            for h in (rl.get('houseList') or dt.get('houseList') or []):
                if h.get('houseName'): houses.append({'name':h['houseName'],'start':h.get('startTime'),'end':h.get('endTime'),'collect':h.get('collect',0)})
            if houses: it['houses']=houses
            it['legacyType']=o['type']
        else: unmatched.append(o)
    for o in unmatched:
        rl=o.get('raw_list') or {}; dt=o.get('detail') or {}; whs=set(); houses=[]
        if o['type']=='special-show':
            for h in (rl.get('list') or dt.get('list') or []):
                if h.get('houseName'): whs.add(h['houseName']); houses.append({'name':h['houseName'],'start':h.get('startTime'),'end':h.get('endTime'),'collect':h.get('collect',0)})
        else:
            for h in (rl.get('houseList') or dt.get('houseList') or []):
                if h.get('houseName'): whs.add(h['houseName']); houses.append({'name':h['houseName'],'start':h.get('startTime'),'end':h.get('endTime'),'collect':h.get('collect',0)})
        if not whs and rl.get('warehouse'):
            for w in str(rl['warehouse']).split('/'):
                if w.strip(): whs.add(w.strip())
        if not whs:
            for wh,name,full in STORES: whs.add(name)
        price=fnum(rl.get('salesPrice')) or 0.0; orig=fnum(rl.get('originalPrice')) or price
        st={}
        for w in whs:
            wh=NAME2WH.get(w)
            if wh: st[wh]=[price,orig if orig>price else price,1]
        if not st:
            for wh,name,full in STORES: st[wh]=[price,price,1]
        img=rl.get('appImagePath') or rl.get('pcImagePath') or ''
        items.append({'code':str(o.get('productCode') or ('show-'+str(o.get('id')))),'name':rl.get('title') or rl.get('name') or '',
            'en':'','brand':rl.get('brand') or '','dept':'SHOW' if o['type']=='special-show' else 'CN99',
            'deptName':'特惠路演' if o['type']=='special-show' else '其他','cat':'SHOW' if o['type']=='special-show' else '',
            'catName':'特惠路演' if o['type']=='special-show' else '','st':st,'thumb':img,'main':img,
            'unitPrice':None,'unitType':'','url':'','desc':rl.get('content') or rl.get('showContent') or '',
            'legacy':True,'legacyType':o['type'],
            'tags':['促销'] if o['type']=='promotion' else (['新品'] if o['type']=='new' else ['路演']),
            'promo':rl.get('promotionType') or rl.get('promotionContent') or '','promoTag':rl.get('promotionTag') or '',
            'content':rl.get('content') or rl.get('showContent') or '','features':rl.get('productFeatures') or '',
            'spec':rl.get('spec') or '','houses':houses,'orig':orig if orig>price else None,'warehouses':sorted(whs)})
    dept_counts=collections.Counter(it['dept'] for it in items); depts=[]
    order=['CN15','CN01','CN02','CN03','CN04','CN05','CN06','CN07','CN08','CN09','CN10','CN11','CN12','CN13','CN14','CN18','CN19','CN20','CN21','CN22','CN23']
    for d in order:
        if dept_counts.get(d): depts.append({'id':d,'name':DEPT.get(d,d),'count':dept_counts[d]})
    if dept_counts.get('CN99'): depts.append({'id':'CN99','name':'其他','count':dept_counts['CN99']})
    depts=[d for d in depts if d['id']!='SHOW']; depts.sort(key=lambda x:-x['count'])
    if dept_counts.get('SHOW'): depts.append({'id':'SHOW','name':'特惠路演','count':dept_counts['SHOW']})
    payload={'meta':{'updated':time.strftime('%Y-%m-%d'),'total':len(items),'stores':[{'id':i[0],'name':i[1],'full':i[2]} for i in STORES],'source':'开市客微信小程序（Mac 微信抓包）'},'depts':depts,'items':items}
    tmp=SITE/'data.json.tmp'; tmp.write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':')))
    tmp.replace(SITE/'data.json')
    tmp2=SITE/'data.js.tmp'; tmp2.write_text('window.COSTCO_DATA = '+json.dumps(payload,ensure_ascii=False,separators=(',',':'))+';'); tmp2.replace(SITE/'data.js')
    log(f'costco updated items={len(items)} catalog={len(codes)} depts={len(depts)}')
if __name__=='__main__': main()
