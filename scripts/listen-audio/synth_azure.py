#!/usr/bin/env python3
"""듣기 대본 → 소리 파일(mp3). Azure 음성(공식)으로 두 목소리 — 풀이는 선히(ko-KR-SunHiNeural), 정리는 인준(ko-KR-InJoonNeural).

    npm run build                       # 대본은 빌드가 만든다(.next/server/app/api/listen-script/{과목}.body)
    python3 scripts/listen-audio/synth_azure.py <답안 저장소 폴더> [--only OS,CA] [--range 상,중] [--max-chars 450000] [--region koreacentral] [--dry]

- 파일: <답안 저장소>/listen/{과목}/{토픽 id 해시}-{a|b}.mp3 (a = 풀이, b = 정리) · 차림표 <답안 저장소>/listen/manifest.json
- 글이 그대로인 마디는 다시 만들지 않는다(차림표의 해시와 견준다). 대본을 고친 뒤 다시 돌리면 바뀐 마디만 만든다.
- 열쇠는 이 스크립트가 보지 않는다 — 세션의 네트워크 비밀(request_credential)이 요청에 넣어 준다. 다른 곳에서 돌릴 때만 AZURE_SPEECH_KEY 를 준다.
- 무료 구간(F0)은 한 달 50만 자 · 1분 20건이다. --max-chars 를 넘기면 멈춘다(이어서 돌리면 남은 것부터). SSML 은 <speak>·<voice>만 써서 글자 수 = 읽는 글자 수.
- 만든 뒤: 답안 저장소에서 커밋·푸시하면 사이트 「🎧 듣기」에 「🎙 녹음」이 나타난다(사이트를 다시 배포할 필요 없음).
"""
import argparse, hashlib, html, json, os, subprocess, sys, time

VOICE = {"f": "ko-KR-SunHiNeural", "m": "ko-KR-InJoonNeural"}
PART = {"f": "a", "m": "b"}
FORMAT = "audio-24khz-48kbitrate-mono-mp3"  # 1초 = 6,000바이트


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("repo")
    ap.add_argument("--only", default="")
    ap.add_argument("--range", default="상,중,하,")
    ap.add_argument("--max-chars", type=int, default=450000)
    ap.add_argument("--region", default="koreacentral")
    ap.add_argument("--dry", action="store_true", help="만들지 않고 글자 수만 센다")
    a = ap.parse_args()
    src = ".next/server/app/api/listen-script"
    out = os.path.join(a.repo, "listen")
    os.makedirs(out, exist_ok=True)
    mpath = os.path.join(out, "manifest.json")
    man = json.load(open(mpath, encoding="utf8")) if os.path.exists(mpath) else {"v": 1, "items": {}}
    only = [x for x in a.only.split(",") if x]
    ranges = set(a.range.split(","))
    used = made = skipped = 0
    url = f"https://{a.region}.tts.speech.microsoft.com/cognitiveservices/v1"
    key = os.environ.get("AZURE_SPEECH_KEY", "set-by-network-secret")
    try:
        for f in sorted(os.listdir(src)):
            if not f.endswith(".body"):
                continue
            code = f[:-5]
            if only and code not in only:
                continue
            os.makedirs(os.path.join(out, code), exist_ok=True)
            for t in json.load(open(os.path.join(src, f), encoding="utf8")):
                if (t.get("p") or "") not in ranges:
                    continue
                item = man["items"].setdefault(t["id"], {})
                stem = hashlib.sha1(t["id"].encode("utf8")).hexdigest()[:12]
                for p in t["parts"]:
                    ab = PART[p["v"]]
                    text = " ".join(p["s"])
                    h = hashlib.sha1((VOICE[p["v"]] + FORMAT + text).encode("utf8")).hexdigest()[:16]
                    rel = f"{code}/{stem}-{ab}.mp3"
                    path = os.path.join(out, rel)
                    if item.get("h" + ab) == h and os.path.exists(path):
                        skipped += 1
                        continue
                    if used + len(text) > a.max_chars:
                        raise StopIteration
                    used += len(text)
                    if a.dry:
                        made += 1
                        continue
                    ssml = f"<speak version='1.0' xml:lang='ko-KR'><voice name='{VOICE[p['v']]}'>{html.escape(text)}</voice></speak>"
                    for attempt in range(4):
                        r = subprocess.run(
                            ["curl", "-sS", "-o", path, "-w", "%{http_code}", "-X", "POST", url, "-H", f"Ocp-Apim-Subscription-Key: {key}", "-H", "Content-Type: application/ssml+xml",
                             "-H", f"X-Microsoft-OutputFormat: {FORMAT}", "-H", "User-Agent: listen-audio", "--data-binary", ssml.encode("utf8")],
                            capture_output=True)
                        status = r.stdout.decode().strip()
                        if status == "200" and os.path.getsize(path) > 2000:
                            break
                        print(f"  ! {t['t']} {ab}: HTTP {status} {r.stderr.decode()[:120]}", file=sys.stderr)
                        if status in ("401", "403"):
                            raise SystemExit("열쇠가 없거나 틀렸습니다(401/403) — 네트워크 비밀을 확인하세요.")
                        time.sleep(20 if status == "429" else 5)
                    else:
                        if os.path.exists(path):
                            os.remove(path)
                        continue
                    item[ab] = rel
                    item["h" + ab] = h
                    item["s" + ab] = round(os.path.getsize(path) / 6000, 1)
                    made += 1
                    if made % 20 == 0:
                        json.dump(man, open(mpath, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
                        print(f"  {made}개 · {used:,}자 · {t['t']}")
                    time.sleep(3.2)  # 무료 구간 1분 20건
    except StopIteration:
        print(f"--max-chars {a.max_chars:,}자에 닿아 멈춥니다. 다음에 이어서 돌리면 남은 것부터 만듭니다.")
    man["items"] = {k: v for k, v in man["items"].items() if v}
    if not a.dry:
        json.dump(man, open(mpath, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    secs = sum(v.get("sa", 0) + v.get("sb", 0) for v in man["items"].values())
    print(f"만든 마디 {made} · 그대로 둔 마디 {skipped} · 이번에 쓴 글자 {used:,}자 · 차림표 {len(man['items'])}토픽 · {secs / 3600:.1f}시간")


if __name__ == "__main__":
    main()
