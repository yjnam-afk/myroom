import json,glob,io,subprocess,sys
from PIL import Image, ImageDraw
import os
S = os.environ.get('DEDUP_DIR', '/tmp/answer-dedup') + '/'
t=json.load(open(S+'src2sha.json'))
E={a['id']:a for f in glob.glob('/home/user/myroom/src/data/peerAnswers/*.json') for a in json.load(open(f))}
rows=json.load(open(S+sys.argv[1])); out=sys.argv[2]
TW,TH,NP=128,180,4
def thumb(src):
    repo='/home/user/myroom' if src.startswith('/answers/') else '/home/user/myroom-answers'
    data=subprocess.run(['git','-C',repo,'cat-file','blob',t[src]],capture_output=True).stdout
    im=Image.open(io.BytesIO(data)).convert('RGB'); w,h=im.size; s=min(TW/w,TH/h); return im.resize((max(1,int(w*s)),max(1,int(h*s))))
def row(eid,tag):
    im=Image.new('RGB',(TW*NP,TH+12),'white'); d=ImageDraw.Draw(im); d.text((1,0),f"{tag} {len(E[eid]['pages'])}p s={E[eid].get('score')}",fill='blue')
    for k,p in enumerate(E[eid]['pages'][:NP]): im.paste(thumb(p['src']),(k*TW,12))
    return im
per=20; cols=4; bw=TW*NP+8; bh=(TH+12)*2+8
for n in range(0,len(rows),per):
    ch=rows[n:n+per]
    W=Image.new('RGB',(bw*cols,bh*((len(ch)+cols-1)//cols)),'#555')
    for c,r in enumerate(ch):
        x=(c%cols)*bw; y=(c//cols)*bh
        W.paste(row(r[0],f'#{n+c}A'),(x,y)); W.paste(row(r[1],f'#{n+c}B'),(x,y+TH+12))
    W.save(S+f'{out}-{n//per}.png')
for i,r in enumerate(rows): print(i,r[0],'|',r[1])
