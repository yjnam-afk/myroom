#!/usr/bin/env python3
"""140회 정보관리 기출 「📐 해설집 개념도 보기」 그림을 해설집 쪽에서 다시 자른다.

  python3 scripts/haesul140-crop.py <해설 쪽 폴더> <내보낼 폴더>

해설 쪽 폴더 = public/answers/기출해설집/정보관리/140회 의 itpe140-{교시}-{번호}-{쪽}.webp (1100x1556).
PLAN = 문항마다 (쪽, 위, 아래[, 위 고정, 아래 고정]) — 쪽을 눈으로 보고 적은 개념도 자리(원본 화소).
고정이 아니면 가까운 빈 줄로 맞춘다. 여러 자리는 세로로 잇는다. 해설에 그림이 없는 문항은 PLAN 에 없다
(202 · 304 · 404 · 405 · 406 — questions.json 에서 image 를 뺐다).
"""
import sys
from PIL import Image
import numpy as np
SRC,OUT=sys.argv[1].rstrip('/')+'/',sys.argv[2].rstrip('/')+'/'
PLAN={
'101':[(1,455,740)],'102':[(1,705,1095,0,1)],'103':[(1,708,983,0,1),(2,135,525,0,1)],'104':[(1,690,1100),(2,300,745)],
'105':[(1,632,1045,1,0),(4,135,620)],'106':[(1,858,1235)],'107':[(1,880,1270)],'108':[(1,650,1272)],'109':[(1,650,1085)],
'110':[(1,650,1162),(2,518,795,0,1)],'111':[(1,745,1245)],'112':[(2,137,622)],'113':[(1,778,1212)],
'201':[(1,572,1112)],'203':[(1,545,925),(2,235,855)],'204':[(2,365,975)],'205':[(2,135,556,0,1),(2,725,1171,0,1)],'206':[(1,570,1115)],
'301':[(1,550,1025),(5,135,635)],'302':[(2,527,1020)],'303':[(1,990,1422),(2,125,1209,0,1)],'305':[(2,240,1090),(4,135,660)],'306':[(2,605,909,0,1)],
'401':[(1,575,1185),(3,690,1210),(4,125,365)],'402':[(1,580,1032)],'403':[(1,545,1240),(2,645,1335)],
}
X0,X1=55,1055
def runs(blank):
    out=[];s=None
    for i,b in enumerate(blank):
        if b and s is None: s=i
        if not b and s is not None: out.append((s,i)); s=None
    if s is not None: out.append((s,len(blank)))
    return out
def snap(im,y0,y1,tol=32):
    a=np.asarray(im.convert('L'))[:,X0:X1]
    blank=(a.min(axis=1)>225)
    rs=[r for r in runs(blank) if r[1]-r[0]>=5]
    # y0: content start nearest to estimate
    c0=[r for r in rs if abs(r[1]-y0)<=tol]
    ny0=min(c0,key=lambda r:abs(r[1]-y0))[1]-10 if c0 else y0
    c1=[r for r in rs if abs(r[0]-y1)<=tol]
    ny1=min(c1,key=lambda r:abs(r[0]-y1))[0]+10 if c1 else y1
    return max(0,ny0),ny1,bool(c0),bool(c1)
rep={}
for q,regs in PLAN.items():
    parts=[]
    for reg in regs:
        p,y0,y1=reg[:3]
        im=Image.open(f'{SRC}itpe140-{q[0]}-{q[1:]}-{p}.webp').convert('RGB')
        a,b,s0,s1=snap(im,y0,y1)
        if len(reg)>3:
            if reg[3]: a=y0
            if reg[4]: b=y1
        rep.setdefault(q,[]).append((p,y0,y1,a,b,s0,s1))
        parts.append(im.crop((0,a,im.width,b)))
    # common x bbox
    xs0,xs1=10**9,0
    for c in parts:
        g=np.asarray(c.convert('L'))
        cols=np.where(g.min(axis=0)<225)[0]
        if len(cols): xs0=min(xs0,cols[0]); xs1=max(xs1,cols[-1])
    xs0=max(0,xs0-14); xs1=min(parts[0].width,xs1+14)
    parts=[c.crop((xs0,0,xs1,c.height)) for c in parts]
    gap=18
    H=sum(c.height for c in parts)+gap*(len(parts)-1)
    out=Image.new('RGB',(xs1-xs0,H),'white')
    y=0
    for i,c in enumerate(parts):
        out.paste(c,(0,y)); y+=c.height
        if i<len(parts)-1:
            from PIL import ImageDraw
            ImageDraw.Draw(out).line([(0,y+gap//2),(out.width,y+gap//2)],fill=(210,210,210),width=1); y+=gap
    out.save(f'{OUT}k140-{q}.webp',quality=82,method=6)
    print(q,out.size,rep[q])
