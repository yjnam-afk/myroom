"""손글씨 쪽마다 ORB 특징을 뽑아 둔다(가로 640). out: orb/<sha>.npz (kp xy, desc)"""
import sys, io, json, subprocess, glob, os
import numpy as np, cv2
from multiprocessing import Pool
import os
S = os.environ.get('DEDUP_DIR', '/tmp/answer-dedup') + '/'
os.makedirs(S+'orb',exist_ok=True)
def work(args):
    sha,data=args
    im=cv2.imdecode(np.frombuffer(data,np.uint8),cv2.IMREAD_GRAYSCALE)
    if im is None: return sha,0
    h,w=im.shape; s=640/w; im=cv2.resize(im,(640,max(1,int(h*s))),interpolation=cv2.INTER_AREA)
    orb=cv2.ORB_create(nfeatures=1200,scaleFactor=1.2,nlevels=6)
    kp,des=orb.detectAndCompute(im,None)
    if des is None: kp,des=[],np.zeros((0,32),np.uint8)
    np.savez(S+'orb/'+sha+'.npz',xy=np.array([k.pt for k in kp],dtype=np.float32).reshape(-1,2),des=des,hw=np.array(im.shape))
    return sha,len(kp)
def blobs(repo,shas):
    p=subprocess.Popen(['git','-C',repo,'cat-file','--batch'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,env={'GIT_NO_LAZY_FETCH':'1','PATH':'/usr/bin:/bin'})
    for sha in shas:
        p.stdin.write((sha+'\n').encode()); p.stdin.flush()
        head=p.stdout.readline().decode().split(); n=int(head[2]); data=p.stdout.read(n); p.stdout.read(1)
        yield sha,data
    p.stdin.close()
if __name__=='__main__':
    t=json.load(open(S+'src2sha.json'))
    need={'/home/user/myroom':[], '/home/user/myroom-answers':[]}; seen=set()
    for f in sorted(glob.glob('/home/user/myroom/src/data/peerAnswers/*.json')):
        for a in json.load(open(f)):
            if '해설집' in (a.get('exam') or ''): continue
            for p in a['pages']:
                s=t[p['src']]
                if s in seen: continue
                seen.add(s); need['/home/user/myroom' if p['src'].startswith('/answers/') else '/home/user/myroom-answers'].append(s)
    n=0
    with Pool(4) as pool:
        for repo,shas in need.items():
            for sha,k in pool.imap_unordered(work,blobs(repo,shas),chunksize=8): n+=1
    print('done',n)
