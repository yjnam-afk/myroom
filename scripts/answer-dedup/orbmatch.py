import json,glob,numpy as np,cv2,sys,collections
from multiprocessing import Pool
import os
S = os.environ.get('DEDUP_DIR', '/tmp/answer-dedup') + '/'
t=json.load(open(S+'src2sha.json'))
E={a['id']:a for f in glob.glob('/home/user/myroom/src/data/peerAnswers/*.json') for a in json.load(open(f))}
_c={}
def feat(src):
    s=t[src]
    if s not in _c:
        z=np.load(S+'orb/'+s+'.npz'); _c[s]=(z['xy'],z['des'])
        if len(_c)>4000: _c.pop(next(iter(_c)))
    return _c[s]
bf=cv2.BFMatcher(cv2.NORM_HAMMING)
def inliers(a,b):
    """두 쪽이 같은 종이인가 — 비율 검사를 통과한 짝 가운데 한 닮음 변환(이동·배율·작은 회전)에 맞는 수"""
    (xa,da),(xb,db)=a,b
    if len(da)<20 or len(db)<20: return 0
    m=bf.knnMatch(da,db,k=2)
    good=[x for x,y in (p for p in m if len(p)==2) if x.distance<0.75*y.distance]
    if len(good)<8: return len(good)*0
    src=xa[[g.queryIdx for g in good]]; dst=xb[[g.trainIdx for g in good]]
    M,mask=cv2.estimateAffinePartial2D(src,dst,method=cv2.RANSAC,ransacReprojThreshold=4.0)
    if M is None: return 0
    sc=float(np.hypot(M[0,0],M[0,1]))
    if not 0.6<sc<1.7: return 0
    return int(mask.sum())
def work(pr):
    a,b=pr
    A=[feat(p['src']) for p in E[a]['pages']]; B=[feat(p['src']) for p in E[b]['pages']]
    return [a,b,[[inliers(x,y) for y in B] for x in A]]
if __name__=='__main__':
    if sys.argv[1]=='test':
        for a,b in [('peer-h25-ipc','peer-os-ipc-3'),('peer-h25-ipc','peer-os-ipc-2'),('peer-d4-셀테-avl-tree-2','peer-d4-셀테-avl-tree-3'),('peer-k22e-sv-로봇-물류로봇-적용분야-시사점-kpc-91-3-b','peer-k22e-sv-로봇-물류로봇-적용분야-시사점-kpc-91-3-c'),('peer-pm25h-품질-비용','peer-s25c-품질-품질비용'),('peer-os-frag-7','peer-w22-ca-가상메모리-가상메모리-관리기법-단편화와-해결-방안-ns9-4'),('peer-ns19w04s-111-1','peer-ns19w04s-111-3'),('peer-g22-337-자율주행자동차-1','peer-g22-337-자율주행자동차-2'),('peer-ns19w09s-101-1','peer-ns19w09s-101-2')]:
            print(a,'|',b); [print('   ',r) for r in work((a,b))[2]]
    else:
        kind=lambda a:'H' if '해설집' in (a.get('exam') or '') else 'S'
        by=collections.defaultdict(set)
        for a in E.values():
            if kind(a)=='H': continue
            for tt in a.get('topicTitles') or []: by[('t',tt)].add(a['id'])
            for q in a.get('questionIds') or []: by[('q',q)].add(a['id'])
        pairs=set()
        for ids in by.values():
            ids=sorted(ids)
            for i in range(len(ids)):
                for j in range(i+1,len(ids)): pairs.add((ids[i],ids[j]))
        import re
        norm=lambda x:re.sub(r'[\s\W_]+','',x.lower())
        byq=collections.defaultdict(set)
        for a in E.values():
            if kind(a)=='S': byq[norm(a['question'])[:12]].add(a['id'])
        for ids in byq.values():
            ids=sorted(ids)
            if len(ids)>60: continue
            for i in range(len(ids)):
                for j in range(i+1,len(ids)): pairs.add((ids[i],ids[j]))
        # 전체 견주기에서 가깝게 나온 쪽 짝(rel<0.2)이 든 답안 쌍
        d=json.load(open(S+'near.json')); m=d['meta']; sha2=collections.defaultdict(set)
        for a in E.values():
            if kind(a)=='S':
                for pg in a['pages']: sha2[t[pg['src']]].add(a['id'])
        for i,j,c,df,rel,sh in d['near']:
            if rel<0.2:
                for x in sha2.get(m[i][1],()):
                    for y in sha2.get(m[j][1],()):
                        if x!=y: pairs.add((min(x,y),max(x,y)))
        pairs=sorted(pairs); print('pairs',len(pairs),flush=True)
        with Pool(4) as pool: out=pool.map(work,pairs,chunksize=32)
        json.dump(out,open(S+'orbmatch.json','w'),ensure_ascii=False); print('done',len(out))
