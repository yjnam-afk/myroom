"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LAGS, RATES, core } from "@/lib/listenCore";
import type { ListenTopic } from "@/lib/listenData";
import type { ScriptTopic } from "@/lib/listenScript";

/**
 * 🎙 녹음으로 듣기 — 미리 만들어 둔 소리 파일(mp3)을 음악처럼 튼다. 화면을 꺼도, 다른 앱으로 가도 이어진다(잠금 화면에 ⏮ ⏯ ⏭).
 * 2026-11-30 "하루종일 듣기만 하는거가 필요해. 잘때도 틀어놓고 싶은건데" · "예전에 초기에 음성이 있었는데 … 괜찮았어" — 8월에 지운 오디오 강의의 두 목소리(선히 · 인준)다.
 * - 토픽마다 파일 둘: a = 풀이(선히 — 왜 있나 · 어떻게 돌아가나), b = 정리(인준 — 교재 정의 · 특징 · 표 항목 · 두음).
 * - 차례: 새 토픽은 풀이 → 정리. 그 뒤 1 · 3 · 7 · 15개 앞 토픽의 **정리만** 한 번씩(LAGS). 끝까지 가면 처음부터 다시(멈출 때까지).
 * - 파일은 답안 저장소(myroom-answers/listen)에 있고 차림표(manifest.json)에 든 토픽만 튼다. 만드는 법은 scripts/listen-audio/README.md.
 */
export type AudioManifest = { items: Record<string, { a?: string; b?: string; sa?: number; sb?: number }> };
export const AUDIO_BASE = "https://raw.githubusercontent.com/yjnam-afk/myroom-answers/main/listen/";
type Unit = { t: number; part: "a" | "b"; again: boolean };
const RATE_KEY = "listen-audio-rate";

export default function AudioDeck({ list, manifest, labelOf, at, onAt }: { list: ListenTopic[]; manifest: AudioManifest; labelOf: Record<string, string>; at: string; onAt: (id: string) => void }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);
  const [u, setU] = useState(0);
  const [rate, setRate] = useState(1);
  const [tip, setTip] = useState("");
  const [scripts, setScripts] = useState<Record<string, Record<string, ScriptTopic>>>({});
  const st = useRef({ u: 0, on: false, rate: 1 });

  /** 녹음이 있는 토픽만, 고른 차례대로 */
  const have = useMemo(() => list.filter((t) => manifest.items[t.id]?.a || manifest.items[t.id]?.b), [list, manifest]);
  const units = useMemo(() => {
    const out: Unit[] = [];
    have.forEach((t, i) => {
      const f = manifest.items[t.id];
      if (f.a) out.push({ t: i, part: "a", again: false });
      if (f.b) out.push({ t: i, part: "b", again: false });
      for (const lag of LAGS) if (i - lag >= 0 && manifest.items[have[i - lag].id]?.b) out.push({ t: i - lag, part: "b", again: true });
    });
    return out;
  }, [have, manifest]);
  const unit = units[Math.min(u, units.length - 1)];
  const topic = unit ? have[unit.t] : undefined;
  const hours = useMemo(() => units.reduce((a, x) => a + (manifest.items[have[x.t].id]?.[x.part === "a" ? "sa" : "sb"] ?? 0), 0) / 3600, [units, have, manifest]);

  useEffect(() => {
    try {
      const r = Number(window.localStorage.getItem(RATE_KEY));
      if (RATES.includes(r)) {
        setRate(r);
        st.current.rate = r;
      }
    } catch {
      /* 기본 빠르기 */
    }
  }, []);
  // 지금 듣는 과목의 대본(화면에 글로 보인다) — 과목마다 한 번
  const code = topic?.id.split(":")[0] ?? "";
  useEffect(() => {
    if (!code || scripts[code]) return;
    fetch(`/api/listen-script/${code}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((ts: ScriptTopic[]) => setScripts((s) => (s[code] ? s : { ...s, [code]: Object.fromEntries(ts.map((x) => [x.id, x])) })))
      .catch(() => {});
  }, [code, scripts]);

  const load = useCallback(
    (i: number, autoplay: boolean) => {
      const el = audio.current;
      if (!el || !units.length) return;
      const k = ((i % units.length) + units.length) % units.length; // 끝까지 가면 처음부터
      const x = units[k];
      const t = have[x.t];
      const file = manifest.items[t.id]?.[x.part];
      if (!file) return;
      st.current.u = k;
      setU(k);
      if (!x.again) onAt(t.id);
      el.src = AUDIO_BASE + file.split("/").map(encodeURIComponent).join("/");
      // 파일을 바꾸면 빠르기가 기본값으로 돌아가는 브라우저가 있다 — 기본값도 같이 바꿔 둔다
      el.defaultPlaybackRate = st.current.rate;
      el.playbackRate = st.current.rate;
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: `${core(t.n)}${x.part === "a" ? " — 풀이" : x.again ? " — 다시 정리" : " — 정리"}`, artist: `${labelOf[t.id.split(":")[0]] ?? ""} · ${t.g}`, album: "기술사 듣기" });
      }
      if (autoplay)
        el.play().catch(() => {
          st.current.on = false;
          setOn(false);
          setTip("▶ 를 한 번 더 눌러 주세요");
        });
    },
    [units, have, manifest, labelOf, onAt],
  );
  /** 토픽 번호(have 에서)로 옮기기 — 그 토픽의 첫 마디부터 */
  const goTopic = useCallback(
    (ti: number, autoplay: boolean) => {
      const t = Math.max(0, Math.min(have.length - 1, ti));
      const k = units.findIndex((x) => !x.again && x.t === t);
      load(Math.max(0, k), autoplay);
    },
    [have, units, load],
  );
  const start = () => {
    if (!units.length) return;
    st.current.on = true;
    setOn(true);
    setTip("");
    const el = audio.current;
    // 듣던 파일이 그대로 걸려 있으면 이어서, 아니면 듣던 토픽부터
    if (el && el.src && !el.ended && el.currentTime > 0) void el.play().catch(() => setTip("▶ 를 한 번 더 눌러 주세요"));
    else goTopic(Math.max(0, have.findIndex((x) => x.id === at)), true);
  };
  const stop = () => {
    st.current.on = false;
    setOn(false);
    audio.current?.pause();
  };
  // 잠금 화면·이어폰 단추
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (a: MediaSessionAction, f: (() => void) | null) => {
      try {
        ms.setActionHandler(a, f);
      } catch {
        /* 이 브라우저가 모르는 단추 */
      }
    };
    set("play", () => start());
    set("pause", () => stop());
    set("nexttrack", () => goTopic(units[st.current.u].t + 1, st.current.on));
    set("previoustrack", () => goTopic(units[st.current.u].t - 1, st.current.on));
    return () => (["play", "pause", "nexttrack", "previoustrack"] as MediaSessionAction[]).forEach((a) => set(a, null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units, goTopic, at]);
  // 고른 것이 바뀌면 멈춘다
  useEffect(() => {
    stop();
    setU(0);
    st.current.u = 0;
    if (audio.current) audio.current.removeAttribute("src");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units]);

  const faster = () => {
    const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    st.current.rate = r;
    setRate(r);
    if (audio.current) {
      audio.current.defaultPlaybackRate = r;
      audio.current.playbackRate = r;
    }
    try {
      window.localStorage.setItem(RATE_KEY, String(r));
    } catch {
      /* 이번에만 */
    }
  };

  const ctl = "grid h-11 min-w-11 place-items-center rounded-full border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 active:bg-slate-100";
  const part = topic && unit ? scripts[code]?.[topic.id]?.parts.find((p) => p.v === (unit.part === "a" ? "f" : "m")) : undefined;
  if (!have.length) return <p className="py-6 text-center text-sm text-slate-500">고른 범위에는 아직 녹음된 토픽이 없습니다. 「기기 목소리」로 바꾸거나 다른 과목을 골라 주세요.</p>;
  return (
    <div>
      <audio
        ref={audio}
        preload="auto"
        onEnded={() => st.current.on && load(st.current.u + 1, true)}
        onError={() => st.current.on && (setTip("파일을 받지 못해 다음으로 넘어갑니다"), load(st.current.u + 1, true))}
        onPlay={() => ((st.current.on = true), setOn(true))}
        onPause={(e) => !e.currentTarget.ended && ((st.current.on = false), setOn(false))}
      />
      <p className="text-xs text-slate-500">
        {labelOf[code]} · {topic?.g} · <b className="text-slate-700">{(unit?.t ?? 0) + 1}</b> / {have.length}토픽
        {have.length < list.length && <span className="ml-1">(녹음 안 된 {list.length - have.length}개는 건너뜀)</span>}
        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">{unit?.part === "a" ? "풀이 · 선히" : unit?.again ? "↺ 다시 정리 · 인준" : "정리 · 인준"}</span>
      </p>
      <h3 className="mt-1 text-xl font-bold text-slate-900">{topic ? core(topic.n) : ""}</h3>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => goTopic((unit?.t ?? 0) - 1, on)} aria-label="앞 토픽" className={ctl}>
          ⏮
        </button>
        {on ? (
          <button type="button" onClick={stop} aria-label="멈춤" className="grid h-14 flex-1 place-items-center rounded-full bg-slate-900 text-lg font-bold text-white">
            ⏸ 멈춤
          </button>
        ) : (
          <button type="button" onClick={start} aria-label="듣기 시작" className="grid h-14 flex-1 place-items-center rounded-full bg-amber-500 text-lg font-bold text-white">
            ▶ 듣기
          </button>
        )}
        <button type="button" onClick={() => goTopic((unit?.t ?? 0) + 1, on)} aria-label="다음 토픽" className={ctl}>
          ⏭
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={faster} aria-label="빠르기" className={ctl}>
          {rate}×
        </button>
        <span className="text-xs text-slate-500">한 바퀴 {hours >= 1 ? `${hours.toFixed(1)}시간` : `${Math.round(hours * 60)}분`}쯤 · 끝나면 처음부터 다시</span>
        {tip && <span className="text-xs text-amber-700">{tip}</span>}
      </div>
      {part && (
        <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
          {part.s.map((x, i) => (
            <li key={i} className="text-[15px] leading-7 text-slate-700">
              {x}
            </li>
          ))}
        </ul>
      )}
      <details className="mt-4 border-t border-slate-100 pt-3">
        <summary className="cursor-pointer text-sm font-bold text-slate-900">녹음된 토픽 {have.length}개 — 눌러서 그 토픽부터</summary>
        <ol className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
          {have.map((t, i) => (
            <li key={t.id}>
              <button type="button" onClick={() => ((st.current.on = true), setOn(true), goTopic(i, true))} className={`w-full truncate rounded px-1 py-0.5 text-left text-sm hover:bg-slate-100 ${t === topic ? "font-bold text-amber-700" : "text-slate-600"}`}>
                <span className="mr-1 text-xs text-slate-400">{i + 1}</span>
                {core(t.n)}
              </button>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
