"""쪽 그림마다 서명(240x340 회색)을 만든다. git blob 을 바로 읽는다(작업 폴더에 풀지 않는다).
usage: python3 sig.py <repo> <sha list> <out prefix>
out: <prefix>.npy (uint8 [N,340,240]) · <prefix>.json ([sha, w, h] 차례)
"""
import sys, io, json, subprocess
import numpy as np
from PIL import Image
from multiprocessing import Pool

W, H = 240, 340


def work(args):
    sha, data = args
    try:
        im = Image.open(io.BytesIO(data))
        w, h = im.size
        g = im.convert("L").resize((W, H), Image.BILINEAR)
        return sha, w, h, np.asarray(g, dtype=np.uint8)
    except Exception as e:  # noqa
        return sha, 0, 0, None


def blobs(repo, shas):
    p = subprocess.Popen(["git", "-C", repo, "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                         env={"GIT_NO_LAZY_FETCH": "1", "PATH": "/usr/bin:/bin"})
    for sha in shas:
        p.stdin.write((sha + "\n").encode()); p.stdin.flush()
        head = p.stdout.readline().decode().split()
        if len(head) < 3 or head[1] == "missing":
            yield sha, None
            continue
        n = int(head[2])
        data = p.stdout.read(n); p.stdout.read(1)
        yield sha, data
    p.stdin.close()


def main():
    repo, lst, out = sys.argv[1:4]
    shas = [s.strip() for s in open(lst) if s.strip()]
    arr = np.lib.format.open_memmap(out + ".npy", mode="w+", dtype=np.uint8, shape=(len(shas), H, W))
    meta = []
    bad = []
    missing = []

    def present():
        for sha, d in blobs(repo, shas):
            if d is None:
                missing.append(sha)
            else:
                yield sha, d

    with Pool(4) as pool:
        for i, (sha, w, h, g) in enumerate(pool.imap(work, present(), chunksize=16)):
            if g is None:
                bad.append(sha)
                continue
            arr[len(meta)] = g
            meta.append([sha, w, h])
            if i % 2000 == 0:
                print(i, flush=True)
    arr.flush()
    json.dump({"meta": meta, "bad": bad, "missing": missing}, open(out + ".json", "w"))
    print("done", len(meta), "bad", len(bad), "missing", len(missing))

main()
