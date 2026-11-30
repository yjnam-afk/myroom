"""Supertonic 2(한국어) 로 문장 묶음을 소리로 — python3 say2.py <모델 폴더> <문장.txt> <out.wav> [목소리 번호 0~9] [빠르기] [걸음 수]"""
import sys, time, numpy as np, soundfile as sf, sherpa_onnx
M, src, dst = sys.argv[1:4]
sid = int(sys.argv[4]) if len(sys.argv) > 4 else 0
speed = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
steps = int(sys.argv[6]) if len(sys.argv) > 6 else 8
mc = sherpa_onnx.OfflineTtsModelConfig(supertonic=sherpa_onnx.OfflineTtsSupertonicModelConfig(
    duration_predictor=f"{M}/duration_predictor.int8.onnx", text_encoder=f"{M}/text_encoder.int8.onnx", vector_estimator=f"{M}/vector_estimator.int8.onnx",
    vocoder=f"{M}/vocoder.int8.onnx", tts_json=f"{M}/tts.json", unicode_indexer=f"{M}/unicode_indexer.bin", voice_style=f"{M}/voice.bin"), num_threads=4, provider="cpu")
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=mc))
g = sherpa_onnx.GenerationConfig(); g.sid = sid; g.speed = speed; g.num_steps = steps; g.extra = {"lang": "ko"}
out = []; t0 = time.time()
for l in [x.strip() for x in open(src, encoding="utf-8") if x.strip()]:
    a = tts.generate(l, g)
    out += [np.asarray(a.samples, dtype=np.float32), np.zeros(int(a.sample_rate * 0.45), dtype=np.float32)]
w = np.concatenate(out); sf.write(dst, w, tts.sample_rate)
print("목소리", sid, "길이(초)", round(len(w) / tts.sample_rate, 1), "만드는 데(초)", round(time.time() - t0, 1))
