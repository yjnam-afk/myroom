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


## 녹음으로 듣기 — 선히 · 인준 두 목소리 (2026-11-30)

사용자는 기기 목소리와 위의 오프라인 목소리를 모두 불편해했고, 8월에 지운 「오디오 강의」의 목소리(마이크로소프트 선히 · 인준)는 괜찮았다고 했다.
그때는 엣지 브라우저 전용 길을 돌아서 썼다 — 지금은 같은 목소리를 **Azure 음성(공식)** 으로 만든다. 소리 파일이라 화면을 꺼도, 밤새 이어진다.

1. 대본: `src/lib/listenScript.ts` — 토픽마다 풀이(선히: 왜 있나 · 어떻게 돌아가나 · 예)와 정리(인준: 교재 정의 · 특징 · 표 항목 · 두음). 빌드하면 `/api/listen-script/{과목}` 로 나온다.
2. 만들기: `npm run build` 뒤 `python3 scripts/listen-audio/synth_azure.py <답안 저장소 폴더> --range 상,중` (머리말에 옵션). 글이 그대로인 마디는 건너뛴다.
   - 전체 70만 자(상 17만 · 상·중 47만). Azure 무료 구간은 한 달 50만 자라 상·중을 먼저 만들고 나머지는 다음 달에(또는 유료 구간).
   - 열쇠: Azure 「Speech」 리소스(지역 Korea Central · 가격 Free F0)의 키. 이 세션에서는 `request_credential`(host `koreacentral.tts.speech.microsoft.com`, header `Ocp-Apim-Subscription-Key`)로 받는다 — 스크립트·저장소에 적지 않는다.
3. 올리기: 답안 저장소에서 `listen/` 을 커밋·푸시. 사이트 `/listen` 이 `/ans2/listen/manifest.json` 을 읽어 「🎙 녹음」을 보인다(`src/app/listen/AudioDeck.tsx` — 파일은 raw.githubusercontent.com 에서 바로 받는다).
4. 시험: scratchpad `ui/audiodeck.js`(가짜 차림표·무음 파일로 차례 · 멈춤 · 빠르기). **실제 목소리와 아이폰 잠금 화면에서 이어지는지는 사용자 기기에서만 확인된다.**
