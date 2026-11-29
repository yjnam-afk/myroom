import json,glob,collections,numpy as np,sys
import os
S = os.environ.get('DEDUP_DIR', '/tmp/answer-dedup') + '/'
t=json.load(open(S+'src2sha.json'))
E={}
for f in sorted(glob.glob('/home/user/myroom/src/data/peerAnswers/*.json')):
    for a in json.load(open(f)): a['_f']=f[-7:-5]; E[a['id']]=a
sha2=collections.defaultdict(list)
for a in E.values():
    for k,p in enumerate(a['pages']): sha2[t[p['src']]].append((a['id'],k))
d=json.load(open(S+'near.json')); m=d['meta']
x=np.array([n[4] for n in d['near']]); print(np.histogram(x,bins=[0,.02,.05,.08,.1,.15,.2,.3,.5,1.5]))
T=float(sys.argv[1]) if len(sys.argv)>1 else 0.15
pp=collections.defaultdict(dict)   # (A,B) -> {(ka,kb): rel}
for i,j,c,df,rel,sh in d['near']:
    if rel>=T: continue
    for (a,ka) in sha2[m[i][1]]:
        for (b,kb) in sha2[m[j][1]]:
            if a==b: continue
            key,val=((a,b),(ka,kb)) if a<b else ((b,a),(kb,ka))
            pp[key][val]=min(rel,pp[key].get(val,9))
# 같은 파일을 쓰는 쪽(바이트 같음)도 넣는다
for s,lst in sha2.items():
    for x1 in range(len(lst)):
        for x2 in range(x1+1,len(lst)):
            (a,ka),(b,kb)=lst[x1],lst[x2]
            if a==b: continue
            key,val=((a,b),(ka,kb)) if a<b else ((b,a),(kb,ka))
            pp[key][val]=0.0
rows=[]
for (a,b),mp in pp.items():
    na,nb=len(E[a]['pages']),len(E[b]['pages'])
    ca=len({k for k,_ in mp}); cb=len({k for _,k in mp})
    rows.append(dict(a=a,b=b,na=na,nb=nb,ca=ca,cb=cb,mx=round(max(mp.values()),3),pairs=sorted([list(k)+[v] for k,v in mp.items()])))
json.dump(rows,open(S+'entpairs.json','w'),ensure_ascii=False)
full=[r for r in rows if r['ca']==r['na'] and r['cb']==r['nb']]
sub=[r for r in rows if (r['ca']==r['na'] or r['cb']==r['nb']) and r not in full]
part=[r for r in rows if r not in full and r not in sub]
print('entry pairs',len(rows),'full',len(full),'one inside other',len(sub),'partial',len(part))
kind=lambda a:'H' if '해설집' in (E[a].get('exam') or '') else 'S'
print('full by kind',collections.Counter(kind(r['a'])+kind(r['b']) for r in full))
print('sub by kind',collections.Counter(kind(r['a'])+kind(r['b']) for r in sub))
print('part by kind',collections.Counter(kind(r['a'])+kind(r['b']) for r in part))
