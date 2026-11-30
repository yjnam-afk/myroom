# 듣기용 소리 파일 만들기(시험 단계)

브라우저의 읽어 주기는 휴대폰 화면이 꺼지면 멈춘다. 화면을 끄고 들으려면 소리 파일(mp3)을 미리 만들어 `<audio>` 로 틀어야 한다.
2026-11-30 에 이 세션에서 **만들 수 있다는 것만** 확인했다(본보기 42초 — 만드는 데 1.7초). 목소리가 들을 만한지는 사용자가 듣고 정한다 — 아직 사이트에 넣지 않았다.

```bash
python3 -m venv v1 && ./v1/bin/pip install "sherpa-onnx<2" soundfile numpy   # 2.x 휠은 한국어 발음 변환(espeak)이 빠져 있어 소리가 안 나온다
curl -sLO https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-mimic3-ko_KO-kss_low.tar.bz2 && tar xjf vits-mimic3-ko_KO-kss_low.tar.bz2
./v1/bin/python say.py vits-mimic3-ko_KO-kss_low 문장.txt out.wav        # 한 줄에 한 문장
ffmpeg -i out.wav -ac 1 -b:a 48k out.mp3
```

- 모델은 GitHub 릴리스에서 받는다(이 세션에서 huggingface 는 안 열린다). 목소리는 KSS(여성 한 명) 낮은 품질 판 하나뿐이다.
- 영문 낱말(CPU · Ring Level …)은 한국어 발음 변환기가 읽어 어색할 수 있다(영어 발음 기호 일부를 건너뛴다는 경고가 나온다).
- 넣기로 하면: 토픽마다 「핵심」 카드 한 개 = mp3 한 개(읽을 문장은 `src/lib/listenCore.ts` 의 `cardLines`), 답안 저장소에 두고 `/ans2/…` 로 받는다. 712개 × 10초쯤 = 두 시간, 40MB 남짓.

## 2026-11-30 — 첫 목소리(mimic3 KSS)는 「들을만하지 않아」

사용자가 본보기를 듣고 못 쓰겠다고 했다. 그 목소리(`say.py`)는 쓰지 않는다.

다음 후보: **Supertonic 2**(한국어 지원, 목소리 10가지) — `say2.py`. sherpa-onnx 2.x 휠 그대로 된다(espeak 이 필요 없다).

```bash
pip install sherpa-onnx soundfile numpy
curl -sLO https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-tts-int8-2026-03-06.tar.bz2 && tar xjf sherpa-onnx-supertonic-tts-int8-2026-03-06.tar.bz2
python3 say2.py sherpa-onnx-supertonic-tts-int8-2026-03-06 문장.txt out.wav 0 1.0 8   # 목소리 번호 0~9 · 빠르기 · 걸음 수
ffmpeg -i out.wav -ac 1 -b:a 64k out.mp3
```

- 언어는 `GenerationConfig.extra = {"lang": "ko"}` 로 준다. 44.1kHz. 본보기 59초를 만드는 데 4초.
- 릴리스 파일 이름은 GitHub API 로 목록을 못 받아(이 세션에서 그 저장소 API 가 막혀 있다) 이름을 짐작해 찾았다 — `…/releases/download/tts-models/<이름>` 에 HEAD 를 보내 200 인지 본다.
- 목소리 0번·5번 본보기를 사용자에게 보냈다. 답을 듣기 전에는 전 토픽을 만들지 않는다.
