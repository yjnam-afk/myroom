"""두 쪽을 크게 나란히. usage: side.py out.png idA:k idB:k [idA:k idB:k ...]  (k는 1부터)"""
import sys,json,glob,io,subprocess
from PIL import Image
import os
S = os.environ.get('DEDUP_DIR', '/tmp/answer-dedup') + '/'
t=json.load(open(S+'src2sha.json'))
E={a['id']:a for f in glob.glob('/home/user/myroom/src/data/peerAnswers/*.json') for a in json.load(open(f))}
def img(spec,w):
    i,k=spec.rsplit(':',1); src=E[i]['pages'][int(k)-1]['src']
    repo='/home/user/myroom' if src.startswith('/answers/') else '/home/user/myroom-answers'
    data=subprocess.run(['git','-C',repo,'cat-file','blob',t[src]],capture_output=True).stdout
    im=Image.open(io.BytesIO(data)).convert('RGB'); return im.resize((w,int(im.size[1]*w/im.size[0])))
specs=sys.argv[2:]; w=1900//len(specs)
ims=[img(s,w) for s in specs]
W=Image.new('RGB',(w*len(ims),max(i.size[1] for i in ims)),'white')
for n,i in enumerate(ims): W.paste(i,(n*w,0))
W.save(sys.argv[1])
