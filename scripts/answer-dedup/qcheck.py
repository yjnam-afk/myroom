"""같은 문제에 걸린 답안 쌍(qpairs)의 쪽을 전부 견준다(세로 ±40 · 가로 ±8). out: qcheck.json"""
import json,glob,numpy as np,sys
from multiprocessing import Pool
import os
S = os.environ.get('DEDUP_DIR', '/tmp/answer-dedup') + '/'
t=json.load(open(S+'src2sha.json'))
E={a['id']:a for f in glob.glob('/home/user/myroom/src/data/peerAnswers/*.json') for a in json.load(open(f))}
idx={}; arrs={}
for n in ('sig1','sig2'):
    m=json.load(open(S+n+'.json'))['meta']; arrs[n]=np.load(S+n+'.npy',mmap_mode='r')
    for i,x in enumerate(m): idx[x[0]]=(n,i)
def page(src):
    n,i=idx[t[src]]; return np.asarray(arrs[n][i],dtype=np.int16)
def rel(a,b):
    best=9.0
    for dx in (-8,0,8):
        if dx>0: a2,b2=a[:,dx:],b[:,:240-dx]
        elif dx<0: a2,b2=a[:,:240+dx],b[:,-dx:]
        else: a2,b2=a,b
        for sh in range(-40,41,4):
            if sh>=0: x,y=a2[sh:],b2[:340-sh]
            else: x,y=a2[:340+sh],b2[-sh:]
            r=float(np.abs(x-y).sum())/(float((255-x).sum()+(255-y).sum())+1)
            if r<best: best=r
    return best
def work(pr):
    a,b=pr
    A=[page(p['src']) for p in E[a]['pages']]; B=[page(p['src']) for p in E[b]['pages']]
    M=[[round(rel(x,y),3) for y in B] for x in A]
    return [a,b,M]
if __name__=='__main__':
    Q=json.load(open(S+'qpairs.json')); pairs=[tuple(p) for k in ('H','S') for p in Q[k]]
    with Pool(4) as pool: out=pool.map(work,pairs,chunksize=8)
    json.dump(out,open(S+'qcheck.json','w'),ensure_ascii=False); print('done',len(out))
