import sys, time, sherpa_onnx, soundfile as sf, numpy as np
M = sys.argv[1]
cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=f"{M}/ko_KO-kss_low.onnx", tokens=f"{M}/tokens.txt", data_dir=f"{M}/espeak-ng-data"),
    num_threads=4, provider="cpu"))
tts = sherpa_onnx.OfflineTts(cfg)
lines = [l.strip() for l in open(sys.argv[2], encoding="utf-8") if l.strip()]
out = []; t0 = time.time()
for l in lines:
    a = tts.generate(l, sid=0, speed=1.0)
    out.append(np.asarray(a.samples, dtype=np.float32)); out.append(np.zeros(int(a.sample_rate * 0.45), dtype=np.float32))
    sr = a.sample_rate
w = np.concatenate(out); sf.write(sys.argv[3], w, sr)
print("줄", len(lines), "길이(초)", round(len(w) / sr, 1), "만드는 데(초)", round(time.time() - t0, 1), "sr", sr)
