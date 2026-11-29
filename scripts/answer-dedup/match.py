"""모든 쪽 그림끼리 견줘 가까운 짝을 찾는다.
1) 작은 서명(68x48, 평균을 뺀 상관) > CT 인 짝을 후보로  2) 240x340 에서 세로 밀림 ±40 안의 가장 작은 평균 차로 확인.
out: near.json {meta:[[set,sha,w,h]], near:[[i,j,corr,diff,shift]]}"""
import sys, json
import numpy as np
import os
S = os.environ.get('DEDUP_DIR', '/tmp/answer-dedup') + '/'
names = sys.argv[1:]
CT = 0.80
arrs = []; meta = []; base = []
for n in names:
    m = json.load(open(S + n + '.json'))['meta']
    a = np.load(S + n + '.npy', mmap_mode='r')[:len(m)]
    base.append(len(meta)); arrs.append(a); meta += [[n] + x for x in m]
N = len(meta)
print('pages', N, flush=True)
X = np.empty((N, 68 * 48), dtype=np.float32)
k = 0
for a in arrs:
    for s in range(0, len(a), 2000):
        b = np.asarray(a[s:s + 2000], dtype=np.float32) / 255.0
        b = b.reshape(len(b), 68, 5, 48, 5).mean(axis=(2, 4)).reshape(len(b), -1)
        X[k:k + len(b)] = b; k += len(b)
X -= X.mean(1, keepdims=True)
X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-9
cand = []
for s in range(0, N, 1000):
    c = X[s:s + 1000] @ X.T
    ii, jj = np.nonzero(c > CT)
    for i, j in zip(ii, jj):
        if s + i < j: cand.append((int(s + i), int(j), float(c[i, j])))
    if s % 5000 == 0: print(s, len(cand), flush=True)
print('candidates', len(cand), flush=True)

def big(i):
    for b, a in zip(reversed(base), reversed(arrs)):
        if i >= b: return np.asarray(a[i - b], dtype=np.int16)

def diff(a, b, maxs=40):
    """세로 밀림 안에서 가장 작은 (평균 차, 잉크 대비 차, 밀림). 잉크 대비 차 = 차의 합 / 두 쪽 잉크 합 — 거의 빈 쪽끼리 같다고 나오지 않게."""
    best = (1e9, 1e9, 0)
    for sh in range(-maxs, maxs + 1, 2):
        if sh >= 0: x, y = a[sh:], b[:340 - sh]
        else: x, y = a[:340 + sh], b[-sh:]
        ad = np.abs(x - y)
        ink = float((255 - x).sum() + (255 - y).sum()) + 1.0
        rel = float(ad.sum()) / ink
        if rel < best[1]: best = (float(ad.mean()), rel, sh)
    return best

out = []
for n, (i, j, c) in enumerate(cand):
    d, rel, sh = diff(big(i), big(j))
    out.append([i, j, round(c, 3), round(d, 2), round(rel, 3), sh])
    if n % 5000 == 0: print('verify', n, flush=True)
json.dump({'meta': meta, 'near': out}, open(S + 'near.json', 'w'))
print('done', len(out))
