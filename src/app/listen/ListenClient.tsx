"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LAGS, RATES, VOICE_KEY, cardLines, core, koVoices } from "@/lib/listenCore";
import type { ListenTopic } from "@/lib/listenData";
import AudioDeck, { type AudioManifest } from "./AudioDeck";

/**
 * 🎧 듣기 화면 본체 — 과목·범위를 고르고 ▶ 하나.
 * - 무엇을: 고른 과목의 토픽 가운데 중요도 범위(상 · 상·중 · 전체)에 드는 것. 차례는 토픽 지도 차례.
 * - 어떻게: 새 토픽은 카드(「○○은, 정의」 + 특징 + 표 전부의 항목)를 두 번, 그 뒤 1·3·7·15개 앞 토픽의 카드를 한 번씩(LAGS). 끝나면 처음부터 다시.
 * - 화면에는 지금 읽는 토픽과 문장을 크게 보인다(소리를 못 켜는 자리에서는 눈으로 따라 읽어도 된다).
 * - 소리는 브라우저의 읽어 주기다 — 휴대폰은 화면이 꺼지면 멈춘다(듣는 동안 화면을 붙잡아 둔다).
 * 고른 것·듣던 자리는 이 브라우저에 기억한다(`listen-v1`). 목소리·빠르기는 지하철 읽기 화면과 같은 열쇠를 쓴다.
 */
type Sub = { code: string; label: string; n: { 상: number; 중: number; 하: number } };
type Unit = { t: number; again: boolean };
type Step = { say?: string; wait?: number; li: number };
type Saved = { subs: string[]; range: number; size: number; at: string };

const KEY = "listen-v1";
const RATE_KEY = "commute-listen-rate";
const RANGES = ["상만", "상·중", "전체"];
const SIZES = ["핵심", "자세히"];
/** 분량 → 카드 단계(listenCore.cardLines). 핵심 = 정의·특징·표 전부의 항목 / 자세히 = + 리드문·항목 설명·키워드·결론 */
const levelOf = (size: number) => (size ? 2 : 0);
const inRange = (p: string, range: number) => range === 2 || p === "상" || (range === 1 && p === "중");
type Lock = { release: () => Promise<void> };

export default function ListenClient({ subjects }: { subjects: Sub[] }) {
  const [ok, setOk] = useState<boolean | null>(null);
  const [subs, setSubs] = useState<string[]>([]);
  const [range, setRange] = useState(0);
  const [size, setSize] = useState(0);
  const [rate, setRate] = useState(1);
  const [voiceName, setVoiceName] = useState("");
  /** 지금 쓰는 목소리 이름(고른 것이 없으면 이 기기에서 가장 나은 것 — 유나가 있으면 유나) */
  const [voiceNow, setVoiceNow] = useState("");
  const [tip, setTip] = useState("");
  const [data, setData] = useState<Record<string, ListenTopic[]>>({});
  const [on, setOn] = useState(false);
  const [cur, setCur] = useState<{ u: number; li: number } | null>(null);
  const [at, setAt] = useState("");
  const [ready, setReady] = useState(false);
  /** 녹음(선히 · 인준) 차림표 — 답안 저장소에 소리 파일이 있는 토픽. 없으면 기기 목소리만 */
  const [manifest, setManifest] = useState<AudioManifest | null>(null);
  /** 녹음으로 들을까(기본) 기기 목소리로 들을까 */
  const [rec, setRec] = useState(true);

  const eng = useRef({ on: false, units: [] as Unit[], steps: [] as Step[], u: 0, k: 0, token: 0, rate: 1, size: 0, voice: "" });
  const keep = useRef<SpeechSynthesisUtterance | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lock = useRef<Lock | null>(null);

  // 기억해 둔 것 불러오기
  useEffect(() => {
    setOk("speechSynthesis" in window);
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
    try {
      const s = JSON.parse(window.localStorage.getItem(KEY) || "{}") as Partial<Saved>;
      const known = new Set(subjects.map((x) => x.code));
      setSubs((s.subs ?? []).filter((c) => known.has(c)));
      if (s.range === 1 || s.range === 2) setRange(s.range);
      if (s.size === 1) {
        setSize(1);
        eng.current.size = 1;
      }
      if (s.at) setAt(s.at);
      const r = Number(window.localStorage.getItem(RATE_KEY));
      if (RATES.includes(r)) {
        setRate(r);
        eng.current.rate = r;
      }
      const v = window.localStorage.getItem(VOICE_KEY) || "";
      setVoiceName(v);
      eng.current.voice = v;
    } catch {
      /* 기본값 */
    }
    setReady(true);
    fetch("/ans2/listen/manifest.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((m: AudioManifest | null) => m?.items && setManifest(m))
      .catch(() => {});
    // 목소리 목록은 늦게 오는 브라우저가 있다 — 오면 지금 쓸 목소리 이름을 다시 적는다
    if (!("speechSynthesis" in window)) return;
    const show = () => {
      const vs = koVoices();
      setVoiceNow((vs.find((v) => v.name === eng.current.voice) ?? vs[0])?.name ?? "");
    };
    show();
    window.speechSynthesis.addEventListener?.("voiceschanged", show);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", show);
  }, [subjects]);

  const save = useCallback((patch: Partial<Saved>) => {
    try {
      const s = JSON.parse(window.localStorage.getItem(KEY) || "{}") as Partial<Saved>;
      window.localStorage.setItem(KEY, JSON.stringify({ ...s, ...patch }));
    } catch {
      /* 이번에만 적용 */
    }
  }, []);

  // 고른 과목의 재료 받기(과목마다 한 번)
  useEffect(() => {
    for (const code of subs) {
      if (data[code]) continue;
      fetch(`/api/listen/${code}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((ts: ListenTopic[]) => setData((d) => (d[code] ? d : { ...d, [code]: ts })))
        .catch(() => setTip("자료를 받지 못했습니다 — 통신을 확인해 주세요"));
    }
  }, [subs, data]);

  /** 들을 토픽 — 과목 차례(화면의 과목 차례) → 토픽 지도 차례 */
  const list = useMemo(() => subjects.filter((s) => subs.includes(s.code)).flatMap((s) => (data[s.code] ?? []).filter((t) => inRange(t.p, range))), [subjects, subs, data, range]);
  const loading = subs.some((c) => !data[c]);
  const units = useMemo(() => {
    const out: Unit[] = [];
    list.forEach((_, i) => {
      out.push({ t: i, again: false });
      for (const lag of LAGS) if (i - lag >= 0) out.push({ t: i - lag, again: true });
    });
    return out;
  }, [list]);
  const labelOf = useMemo(() => Object.fromEntries(subjects.map((s) => [s.code, s.label])), [subjects]);

  const holdScreen = useCallback(async () => {
    try {
      const wl = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<Lock> } }).wakeLock;
      if (wl && !lock.current) lock.current = await wl.request("screen");
    } catch {
      /* 못 붙잡아도 읽기는 한다 */
    }
  }, []);
  const halt = () => {
    eng.current.token++;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  };
  const stop = useCallback(() => {
    eng.current.on = false;
    halt();
    setOn(false);
    lock.current?.release().catch(() => {});
    lock.current = null;
  }, []);

  const stepsOf = useCallback(
    (u: Unit): Step[] => {
      const lines = cardLines(list[u.t], levelOf(eng.current.size));
      const once: Step[] = [...lines.map((say, li) => ({ say, li })), { wait: 900, li: lines.length - 1 }];
      return u.again ? once : [...once, ...once]; // 새 토픽은 두 번
    },
    [list],
  );

  const play = useCallback(
    (u: number, k: number) => {
      const e = eng.current;
      if (!e.on || !e.units.length) return;
      if (u >= e.units.length) u = 0; // 끝까지 들었으면 처음부터 다시
      if (k === 0 || u !== e.u || !e.steps.length) {
        e.steps = stepsOf(e.units[u]);
        if (!e.units[u].again) {
          const id = list[e.units[u].t]?.id ?? "";
          setAt(id);
          save({ at: id });
        }
      }
      e.u = u;
      e.k = k;
      if (k >= e.steps.length) {
        play(u + 1, 0);
        return;
      }
      const step = e.steps[k];
      setCur({ u, li: step.li });
      const token = ++e.token;
      const next = () => {
        if (eng.current.token === token && eng.current.on) play(u, k + 1);
      };
      if (step.wait) {
        timer.current = setTimeout(next, step.wait / Math.max(e.rate, 0.8));
        return;
      }
      const ut = new SpeechSynthesisUtterance(step.say ?? "");
      ut.lang = "ko-KR";
      ut.rate = e.rate;
      const vs = koVoices();
      const voice = vs.find((v) => v.name === e.voice) ?? vs[0];
      if (voice) ut.voice = voice;
      ut.onend = next;
      ut.onerror = (ev) => {
        if (ev.error === "interrupted" || ev.error === "canceled") return;
        if (ev.error === "not-allowed") {
          stop();
          setTip("▶ 를 한 번 더 눌러 주세요");
          return;
        }
        next();
      };
      keep.current = ut; // 읽는 도중에 지워지면 끝났다는 신호가 안 오는 브라우저가 있다
      window.speechSynthesis.speak(ut);
    },
    [list, save, stepsOf, stop],
  );

  /** from = 토픽 번호(목록에서). 없으면 듣던 자리(없으면 처음) */
  const start = useCallback(
    (from?: number) => {
      if (!units.length) return;
      const e = eng.current;
      e.units = units;
      let t = from ?? list.findIndex((x) => x.id === at);
      if (t < 0) t = 0;
      const u = Math.max(0, units.findIndex((x) => !x.again && x.t === t));
      e.on = true;
      halt();
      setOn(true);
      setTip("");
      void holdScreen();
      play(u, 0);
    },
    [units, list, at, play, holdScreen],
  );

  // 고른 것이 바뀌면 멈춘다(차례표가 달라진다)
  useEffect(() => {
    if (eng.current.on) stop();
    setCur(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subs, range]);

  // 다른 앱에 갔다 오면 읽기가 끊겨 있다 — 돌아오면 그 줄부터
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible" || !eng.current.on) return;
      lock.current = null;
      void holdScreen();
      if (!window.speechSynthesis.speaking && !timer.current) {
        halt();
        play(eng.current.u, eng.current.k);
      }
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [play, holdScreen]);
  useEffect(
    () => () => {
      eng.current.on = false;
      halt();
      lock.current?.release().catch(() => {});
    },
    [],
  );

  const toggleSub = (code: string) => {
    const next = subs.includes(code) ? subs.filter((c) => c !== code) : [...subs, code];
    setSubs(next);
    save({ subs: next });
  };
  const allSubs = () => {
    const next = subs.length === subjects.length ? [] : subjects.map((s) => s.code);
    setSubs(next);
    save({ subs: next });
  };
  const pickRange = (r: number) => {
    setRange(r);
    save({ range: r });
  };
  const pickSize = (z: number) => {
    eng.current.size = z;
    setSize(z);
    save({ size: z });
    if (eng.current.on) start(eng.current.units[eng.current.u]?.t);
  };
  const faster = () => {
    const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    eng.current.rate = r;
    setRate(r);
    try {
      window.localStorage.setItem(RATE_KEY, String(r));
    } catch {
      /* 이번에만 적용 */
    }
    if (eng.current.on) {
      halt();
      play(eng.current.u, eng.current.k);
    }
  };
  const nextVoice = () => {
    const vs = koVoices();
    if (vs.length <= 1) {
      setTip(vs.length ? `이 기기의 한국어 목소리는 하나뿐입니다(${vs[0].name})` : "이 기기에 한국어 목소리가 없습니다");
      return;
    }
    const i = (vs.findIndex((v) => v.name === (voiceName || vs[0].name)) + 1) % vs.length;
    eng.current.voice = vs[i].name;
    setVoiceName(vs[i].name);
    setVoiceNow(vs[i].name);
    try {
      window.localStorage.setItem(VOICE_KEY, vs[i].name);
    } catch {
      /* 이번에만 적용 */
    }
    setTip(`목소리 ${i + 1} / ${vs.length} · ${vs[i].name}`);
    if (eng.current.on) {
      halt();
      play(eng.current.u, eng.current.k);
    } else {
      window.speechSynthesis.cancel();
      const ut = new SpeechSynthesisUtterance("이 목소리로 읽습니다.");
      ut.lang = "ko-KR";
      ut.rate = rate;
      ut.voice = vs[i];
      keep.current = ut;
      window.speechSynthesis.speak(ut);
    }
  };
  /** 앞·뒤 토픽으로(다시 듣는 마디는 건너뛴다) */
  const jump = (d: number) => {
    const e = eng.current;
    const t = (cur ? e.units[cur.u]?.t ?? 0 : Math.max(0, list.findIndex((x) => x.id === at))) + d;
    start(Math.max(0, Math.min(list.length - 1, t)));
  };

  /** 고른 토픽 가운데 녹음이 있는 수 — 하나라도 있으면 녹음으로 듣기를 고를 수 있다 */
  const recorded = useMemo(() => (manifest ? list.filter((t) => manifest.items[t.id]).length : 0), [manifest, list]);
  const useRec = rec && recorded > 0;
  const markAt = useCallback(
    (id: string) => {
      setAt(id);
      save({ at: id });
    },
    [save],
  );
  const count = (s: Sub) => (range === 2 ? s.n.상 + s.n.중 + s.n.하 : range === 1 ? s.n.상 + s.n.중 : s.n.상);
  const unit = cur ? units[cur.u] : null;
  const topic = unit ? list[unit.t] : list.find((x) => x.id === at) ?? list[0];
  const topicNo = topic ? list.indexOf(topic) + 1 : 0;
  const lines = topic ? cardLines(topic, levelOf(size)) : [];
  const chip = (active: boolean) => `rounded-full border px-3 py-1.5 text-sm font-semibold ${active ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600"}`;
  const ctl = "grid h-11 min-w-11 place-items-center rounded-full border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 active:bg-slate-100";

  if (ok === false) return <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">이 브라우저에는 글을 읽어 주는 기능이 없습니다. 크롬·사파리·엣지에서 열어 주세요.</p>;
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-slate-900">① 과목</h2>
          <button type="button" onClick={allSubs} className="text-xs text-slate-500 underline">
            {subs.length === subjects.length ? "모두 빼기" : "모두 고르기"}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {subjects.map((s) => (
            <button key={s.code} type="button" aria-pressed={subs.includes(s.code)} onClick={() => toggleSub(s.code)} className={chip(subs.includes(s.code))}>
              {s.label} <span className="font-normal opacity-70">{count(s)}</span>
            </button>
          ))}
        </div>
        <h2 className="mt-4 text-sm font-bold text-slate-900">② 범위(중요도)</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {RANGES.map((r, i) => (
            <button key={r} type="button" aria-pressed={range === i} onClick={() => pickRange(i)} className={chip(range === i)}>
              {r}
            </button>
          ))}
        </div>
        {recorded > 0 && (
          <>
            <h2 className="mt-4 text-sm font-bold text-slate-900">③ 소리</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" aria-pressed={useRec} onClick={() => (stop(), setRec(true))} className={chip(useRec)}>
                🎙 녹음 <span className="font-normal opacity-70">{recorded}</span>
              </button>
              <button type="button" aria-pressed={!useRec} onClick={() => setRec(false)} className={chip(!useRec)}>
                기기 목소리
              </button>
              <span className="text-xs text-slate-500">{useRec ? "화면을 꺼도 이어집니다 · 풀이 → 정리" : "화면이 꺼지면 멈춥니다"}</span>
            </div>
          </>
        )}
        {!useRec && (
          <>
        <h2 className="mt-4 text-sm font-bold text-slate-900">{recorded > 0 ? "④" : "③"} 분량</h2>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {SIZES.map((z, i) => (
            <button key={z} type="button" aria-pressed={size === i} onClick={() => pickSize(i)} className={chip(size === i)}>
              {z}
            </button>
          ))}
          <span className="text-xs text-slate-500">{size === 0 ? "정의 · 특징 · 표 항목" : "+ 항목마다 설명 · 키워드 · 결론"}</span>
        </div>
          </>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {!ready ? null : !subs.length ? (
          <p className="py-6 text-center text-sm text-slate-500">위에서 들을 과목을 골라 주세요.</p>
        ) : loading ? (
          <p className="py-6 text-center text-sm text-slate-500">불러오는 중…</p>
        ) : !list.length ? (
          <p className="py-6 text-center text-sm text-slate-500">이 범위에 드는 토픽이 없습니다. 범위를 넓혀 보세요.</p>
        ) : useRec ? (
          <AudioDeck list={list} manifest={manifest!} labelOf={labelOf} at={at} onAt={markAt} />
        ) : (
          <>
            <p className="text-xs text-slate-500">
              {labelOf[topic?.id.split(":")[0] ?? ""]} · {topic?.g} · <b className="text-slate-700">{topicNo}</b> / {list.length}토픽
              {unit?.again && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-700">↺ 다시 듣기</span>}
            </p>
            <h3 className="mt-1 text-xl font-bold text-slate-900">{topic ? core(topic.n) : ""}</h3>
            <ul className="mt-3 space-y-2">
              {lines.map((x, i) => (
                <li key={i} className={`rounded-lg px-2 py-1 text-[15px] leading-7 ${on && cur?.li === i ? "bg-amber-100 text-slate-900" : "text-slate-700"}`}>
                  {x}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => jump(-1)} aria-label="앞 토픽" className={ctl}>
                ⏮
              </button>
              {on ? (
                <button type="button" onClick={stop} aria-label="멈춤" className="grid h-14 flex-1 place-items-center rounded-full bg-slate-900 text-lg font-bold text-white">
                  ⏸ 멈춤
                </button>
              ) : (
                <button type="button" onClick={() => start()} aria-label="듣기 시작" className="grid h-14 flex-1 place-items-center rounded-full bg-amber-500 text-lg font-bold text-white">
                  ▶ 듣기
                </button>
              )}
              <button type="button" onClick={() => jump(1)} aria-label="다음 토픽" className={ctl}>
                ⏭
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" onClick={faster} aria-label="빠르기" className={ctl}>
                {rate}×
              </button>
              <button type="button" onClick={nextVoice} aria-label="목소리 바꾸기" className={ctl}>
                🗣 {voiceNow || "목소리"}
              </button>
              {!on && topicNo > 1 && (
                <button type="button" onClick={() => start(0)} className={ctl}>
                  ⏪ 처음부터
                </button>
              )}
              {tip && <span className="text-xs text-slate-500">{tip}</span>}
            </div>
          </>
        )}
      </section>

      {list.length > 0 && !useRec && (
        <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <summary className="cursor-pointer text-sm font-bold text-slate-900">들을 토픽 {list.length}개 — 눌러서 그 토픽부터</summary>
          <ol className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
            {list.map((t, i) => (
              <li key={t.id}>
                <button type="button" onClick={() => start(i)} className={`w-full truncate rounded px-1 py-0.5 text-left text-sm hover:bg-slate-100 ${t === topic ? "font-bold text-amber-700" : "text-slate-600"}`}>
                  <span className="mr-1 text-xs text-slate-400">{i + 1}</span>
                  {core(t.n)}
                </button>
              </li>
            ))}
          </ol>
        </details>
      )}

      <p className="px-1 text-xs leading-5 text-slate-500">
        {useRec
          ? "녹음은 두 목소리로 읽습니다 — 풀이(왜 있나 · 어떻게 돌아가나)는 선히, 정리(교재 정의 · 특징 · 표 항목)는 인준. 화면을 끄거나 다른 앱으로 가도 이어지고, 잠금 화면에서 넘길 수 있습니다."
          : "소리는 이 기기에 들어 있는 목소리로 읽습니다. 휴대폰은 화면이 꺼지거나 다른 앱으로 가면 멈춥니다 — 듣는 동안에는 화면이 꺼지지 않게 붙잡아 둡니다. 문장은 교재 정의와 표 항목 그대로입니다."}
      </p>
    </div>
  );
}
