"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * 듣기 — 읽기 화면의 글을 소리로. 두 가지다.
 *
 * 📖 읽기(2026-11-29 "하루종일 듣도록 할 수 있을까"): 화면의 글을 토픽 차례대로 한 번씩 읽는다.
 *   읽을 곳은 읽기 화면(`[d]/page.tsx`)이 `data-say` 를 단 곳 — 값이 있으면 그 글자, 비면 그 자리의 글.
 *
 * 🔁 주입(같은 날 "아무생각없이 들어도 머리에 들어오게 … 반복 주입식 / 머리에 다 넣고 싶다"): 답안지에 쓸 것만 짧게, 되풀이해서 읽는다.
 *   한 토픽은 **답안지 차례**로 읽는다(같은 날 "답안지에 도움될 듣기야?" — 처음엔 정의·특징·표 항목 이름만 읽어 리드문·표의 설명 칸·3단락이 없었다):
 *     「1단락」 리드문 + 정의 → 정의 한 번 더 → 특징 3개
 *     「2단락」 개념도 틀 이름 → 표마다 「○○의 △△?」 (잠깐 쉼) 「항목들」 → (첫 번째 돌 때만) 항목마다 이름과 설명 → 두음 → 항목 한 번 더 → 키워드
 *     「3단락」 결론 유형과 대상(사용자의 돌려막기 시트 — topicFrames) → 이름과 정의로 닫기.
 *   이것을 ×1~×3 되풀이하고, **분류(토픽 서너 개)가 끝날 때마다 그 분류를 묻고 답하며 복습**하고, 바로 앞 분류도 한 번 더 복습한다.
 *   🔂 를 켜면 한 분류만 계속 돈다. 묻고 쉬는 틈은 속으로 따라 말할 자리다 — 안 따라 해도 같은 말이 여러 번 지나간다.
 *   읽는 글은 전부 교재 서브노트 그대로다(정의는 답안용 짧은 정의, 표 항목은 지도·퀴즈와 같은 「외울 이름」). 묻는 말(「…는?」)만 붙인다.
 *
 * 공통:
 * - 브라우저에 든 읽어 주기(speechSynthesis)를 쓴다. 소리 파일이 없다 — 글을 고치면 그 글을 읽는다.
 * - 한 과목이 끝나면 다음 과목으로 넘어가 같은 방식으로 이어 간다(멈출 때까지).
 * - **휴대폰은 화면이 꺼지거나 다른 앱으로 가면 멈춘다**(브라우저 제약). 듣는 동안 화면이 꺼지지 않게 붙잡아 두고(Wake Lock), 돌아오면 그 자리부터 다시 읽는다.
 * - 멈춤은 자리를 기억해 두었다가 그 줄 처음부터 다시 읽는다.
 */
export type DrillTopic = {
  /** 짧은 이름 */
  n: string;
  /** 답안용 짧은 정의 */
  d: string;
  /** 특징 */
  f: string[];
  /** 교재 키워드 */
  k: string[];
  /** 두 개념 토픽의 [이름, 정의] */
  c: [string, string][];
  /** 표 — [표 이름, 외울 이름들, 두음, 이름마다 설명(앞의 표 두 장만)] */
  l: [string, string[], (string | null)?, string[]?][];
  /** 1단락 제목의 리드문 — 「자원 점유의 무한 대기, 교착상태」 */
  h?: string;
  /** 답안 틀 — [개념도 틀 이름, 3단락 유형, 3단락 대상] */
  e?: [string, string, string];
};
type Mode = "read" | "drill";
type Step = { say?: string; wait?: number; el?: HTMLElement | null };
type Unit = { kind: "read" | "drill" | "intro" | "review"; t: number; ts: number[]; label?: string; groupStart: number };

const RATE_KEY = "commute-listen-rate";
const OPT_KEY = "commute-listen-opt";
const AUTO_KEY = "commute-listen-auto";
const RATES = [0.8, 1, 1.2, 1.4, 1.7];
const COUNT = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];

/** 읽기 좋게 — 화면 기호를 쉼으로 */
const clean = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .replace(/\s[—–-]\s/g, ", ")
    .replace(/[·•|/]/g, ", ")
    .replace(/→/g, ", 다음 ")
    .replace(/↔/g, ", 반대로 ")
    .replace(/[*_`「」『』\[\]]/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/,(\s*,)+/g, ",")
    .replace(/\s+/g, " ")
    .trim();
/** 주입에서는 괄호 속 영문 병기를 읽지 않는다 — 「상호 배제 (Mutual Exclusion)」 → 「상호 배제」. 한글이 안 남으면 그대로 */
const core = (s: string) => {
  const x = s.replace(/\s*[(（][^)）]*[)）]/g, "").trim();
  return x.length >= 2 ? x : s;
};
const list = (xs: string[]) => xs.map(core).join(", ");
/** 조사 고르기 — 받침이 있으면 a(은), 없으면 b(는). 영문·숫자로 끝나면 소리로 어림한다(Level → 은, API → 는) */
const josa = (w: string, a: string, b: string) => {
  const ch = w.trim().slice(-1);
  const c = ch.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? a : b;
  return /[lmnrLMNR013678]/.test(ch) ? a : b;
};
/** 「○○의 △△은?」 — 표 이름에 토픽 이름이 이미 들어 있으면 되풀이하지 않는다(「커널, 커널의 주요 역할은?」) */
const ask = (name: string, cap: string) => (cap.replace(/\s/g, "").includes(name.replace(/\s/g, "")) ? `${cap}${josa(cap, "은", "는")}?` : `${name}, ${cap}${josa(cap, "은", "는")}?`);
/** 분류 이름 — 「영역 › 분류」에서 분류만 읽는다 */
const groupName = (g: string) => g.split(" › ").pop() || g;

type Lock = { release: () => Promise<void> };

export default function ListenPlayer({ ids, groups, drill, nextHref }: { ids: string[]; groups: string[]; drill: Record<string, DrillTopic>; nextHref: string }) {
  const router = useRouter();
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState<Mode | null>(null);
  const [rate, setRate] = useState(1);
  const [rounds, setRounds] = useState(2);
  const [loop, setLoop] = useState(false);
  const [warn, setWarn] = useState("");
  const [now, setNow] = useState("");
  /** 늦게 불리는 콜백이 옛 값을 보지 않게 — 지금 상태는 여기 둔다 */
  const st = useRef({ on: null as Mode | null, units: [] as Unit[], steps: [] as Step[], u: 0, k: 0, rate: 1, rounds: 2, loop: false, token: 0, mode: "read" as Mode });
  const keep = useRef<SpeechSynthesisUtterance | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lock = useRef<Lock | null>(null);
  const marked = useRef<HTMLElement | null>(null);

  const mark = (el: HTMLElement | null) => {
    marked.current?.classList.remove("say-now");
    marked.current = el;
    el?.classList.add("say-now");
  };
  const holdScreen = useCallback(async () => {
    try {
      const wl = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<Lock> } }).wakeLock;
      if (wl && !lock.current) lock.current = await wl.request("screen");
    } catch {
      /* 못 붙잡아도 읽기는 한다 — 화면이 꺼지면 멈출 뿐 */
    }
  }, []);
  const freeScreen = () => {
    lock.current?.release().catch(() => {});
    lock.current = null;
  };

  /** 차례표 — 읽기는 토픽마다 하나. 주입은 분류마다 [목차 → 토픽들 → 이 분류 복습 → 앞 분류 복습] */
  const plan = useCallback(
    (mode: Mode): Unit[] => {
      if (mode === "read") return ids.map((_, t) => ({ kind: "read" as const, t, ts: [t], groupStart: t }));
      const out: Unit[] = [];
      const has = ids.map((id) => !!drill[id]);
      let prev: number[] = [];
      for (let i = 0; i < ids.length; ) {
        let j = i;
        while (j < ids.length && groups[j] === groups[i]) j++;
        const ts = Array.from({ length: j - i }, (_, k) => i + k).filter((t) => has[t]);
        if (ts.length) {
          const groupStart = out.length;
          out.push({ kind: "intro", t: ts[0], ts, label: groupName(groups[i]), groupStart });
          for (const t of ts) out.push({ kind: "drill", t, ts: [t], groupStart });
          out.push({ kind: "review", t: ts[0], ts, label: `${groupName(groups[i])} 복습`, groupStart });
          if (prev.length) out.push({ kind: "review", t: prev[0], ts: prev, label: "앞 분류 복습", groupStart });
          prev = ts;
        }
        i = j;
      }
      return out;
    },
    [ids, groups, drill],
  );

  /** 한 마디에서 읽을 것 */
  const stepsOf = useCallback(
    (u: Unit): Step[] => {
      const sec = document.getElementById(ids[u.t]);
      const head = sec?.querySelector<HTMLElement>("h3") ?? null;
      if (u.kind === "read") return sec ? Array.from(sec.querySelectorAll<HTMLElement>("[data-say]")).map((el) => ({ say: clean(el.dataset.say || el.textContent || ""), el })) : [];
      const T = (t: number) => drill[ids[t]];
      if (u.kind === "intro") {
        const names = u.ts.map((t) => T(t).n);
        return [{ say: `${clean(u.label ?? "")}. 토픽 ${COUNT[names.length] || names.length} 개. ${list(names)}.`, el: head }, { wait: 500 }];
      }
      if (u.kind === "review") {
        const out: Step[] = [{ say: `${clean(u.label ?? "")}.`, el: head }];
        for (const t of u.ts) {
          const d = T(t);
          const h = document.getElementById(ids[t])?.querySelector<HTMLElement>("h3") ?? null;
          out.push({ say: `${core(d.n)}${josa(core(d.n), "은", "는")}?`, el: h }, { wait: 1800 }, { say: `${clean(d.d)}.`, el: h });
          if (d.l[0]) out.push({ say: ask(core(d.n), clean(d.l[0][0])), el: h }, { wait: 1800 }, { say: `${list(d.l[0][1])}.${d.l[0][2] ? ` ${d.l[0][2]}.` : ""}`, el: h });
          out.push({ wait: 400 });
        }
        return out;
      }
      // 주입 — 토픽 하나를 rounds 번. 답안지 차례(1단락 정의 → 2단락 개념도·표 → 3단락 결론)로 읽는다
      const d = T(u.t);
      const name = core(d.n);
      const pass = (full: boolean): Step[] => {
        const one: Step[] = [{ say: `${name}.`, el: head }];
        // 1단락 — 리드문이 붙은 제목, 정의, 특징
        one.push({ say: d.h ? `1단락. ${clean(core(d.h))} 정의.` : "1단락. 정의.", el: head });
        one.push({ say: `${clean(d.d)}.`, el: head }, { wait: 300 }, { say: `한 번 더. ${name}${josa(name, "은", "는")}, ${clean(d.d)}.`, el: head });
        for (const [cn, cd] of d.c) one.push({ say: `${core(cn)}. ${clean(cd)}.`, el: head });
        if (d.f.length) one.push({ say: `특징 ${COUNT[d.f.length] || d.f.length} 가지. ${d.f.map(clean).join(". ")}.`, el: head });
        // 2단락 — 개념도 틀, 표(항목 이름 → 설명 → 두음 → 다시)
        if (d.l.length || d.e) one.push({ say: `2단락.${d.e ? ` 개념도는 ${clean(d.e[0])} 틀.` : ""}`, el: head });
        for (const [cap, names, mn, descs] of d.l) {
          const c = clean(cap);
          one.push({ say: ask(name, c), el: head }, { wait: 1800 }, { say: `${list(names)}.`, el: head });
          if (full && descs?.some(Boolean)) {
            one.push({ say: "하나씩.", el: head });
            names.forEach((nm, i) => one.push({ say: descs[i] ? `${core(nm)}. ${clean(descs[i])}.` : `${core(nm)}.`, el: head }));
          }
          if (mn) one.push({ say: `두음, ${mn}.`, el: head });
          one.push({ say: `다시. ${c}. ${list(names)}.`, el: head });
        }
        if (d.k.length) one.push({ say: `키워드. ${list(d.k)}.`, el: head });
        // 3단락 — 결론 유형과 대상
        if (d.e) one.push({ say: `3단락. 결론은 ${clean(d.e[1])}.${d.e[2] ? ` ${clean(d.e[2])}.` : ""}`, el: head });
        one.push({ say: `${name}. ${clean(d.d)}.`, el: head }, { wait: 700 });
        return one;
      };
      const out: Step[] = [];
      for (let r = 0; r < st.current.rounds; r++) {
        if (r > 0) out.push({ say: `${name}, ${r === 1 ? "두" : "세"} 번째.`, el: head });
        out.push(...pass(r === 0));
      }
      return out;
    },
    [ids, drill],
  );

  const play = useCallback(
    (u: number, k: number) => {
      const s = st.current;
      if (!s.on) return;
      if (u >= s.units.length) {
        // 과목 끝 — 다음 과목으로 넘어가 같은 방식으로 이어 간다
        try {
          window.sessionStorage.setItem(AUTO_KEY, s.mode);
        } catch {
          /* 못 적으면 다음 과목에서 단추를 한 번 누르면 된다 */
        }
        router.push(nextHref);
        return;
      }
      if (k === 0 || u !== s.u || !s.steps.length) {
        s.steps = stepsOf(s.units[u]);
        if (k === 0) document.getElementById(ids[s.units[u].t])?.scrollIntoView({ block: "start", behavior: "smooth" });
        const un = s.units[u];
        setNow(un.kind === "drill" ? drill[ids[un.t]]?.n ?? "" : un.label ?? "");
      }
      s.u = u;
      s.k = k;
      if (k >= s.steps.length) {
        // 한 분류만 되풀이 — 그 분류의 복습까지 끝나면 그 분류 처음으로
        const un = s.units[u];
        if (s.loop && un.kind === "review" && s.units[u + 1]?.kind !== "review") {
          play(un.groupStart, 0);
          return;
        }
        play(u + 1, 0);
        return;
      }
      const step = s.steps[k];
      const token = ++s.token;
      const next = () => {
        if (st.current.token === token && st.current.on) play(u, k + 1);
      };
      if (step.el) {
        mark(step.el);
        const r = step.el.getBoundingClientRect();
        if (k > 0 && (r.top < 90 || r.bottom > window.innerHeight - 140)) step.el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      if (step.wait) {
        timer.current = setTimeout(next, step.wait / Math.max(s.rate, 0.8));
        return;
      }
      if (!step.say) {
        next();
        return;
      }
      const ut = new SpeechSynthesisUtterance(step.say);
      ut.lang = "ko-KR";
      ut.rate = s.rate;
      const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("ko"));
      if (voice) ut.voice = voice;
      ut.onstart = () => setWarn("");
      ut.onend = next;
      ut.onerror = (ev) => {
        if (ev.error === "interrupted" || ev.error === "canceled") return;
        if (ev.error === "not-allowed") {
          // 손으로 누르지 않고 시작하려 했다(과목이 바뀐 직후의 아이폰 등) — 단추를 한 번 눌러 달라고 한다
          st.current.on = null;
          setOn(null);
          mark(null);
          setWarn("한 번 눌러 주세요");
          return;
        }
        next();
      };
      keep.current = ut; // 읽는 도중에 지워지면 끝났다는 신호가 안 오는 브라우저가 있다
      window.speechSynthesis.speak(ut);
    },
    [ids, drill, nextHref, router, stepsOf],
  );

  const halt = () => {
    st.current.token++;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    window.speechSynthesis.cancel();
  };
  const stop = useCallback(() => {
    st.current.on = null;
    halt();
    setOn(null);
    freeScreen();
    mark(null);
  }, []);

  /** 지금 화면에 보이는 토픽 */
  const inView = useCallback(() => {
    const line = window.innerHeight / 3;
    let i = 0;
    ids.forEach((id, k) => {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= line) i = k;
    });
    return i;
  }, [ids]);

  /** at 이 없으면 지금 보이는 토픽부터. 같은 방식으로 멈췄던 토픽이 그대로 보이면 멈춘 자리부터 */
  const start = useCallback(
    (mode: Mode, at?: { u: number; k: number }) => {
      const s = st.current;
      const same = s.mode === mode && s.units.length > 0;
      if (!same) {
        s.units = plan(mode);
        s.steps = [];
      }
      let pos = at;
      if (!pos) {
        const t = inView();
        if (same && s.units[s.u] && (s.units[s.u].t === t || s.units[s.u].ts.includes(t))) pos = { u: s.u, k: s.k };
        else {
          // 그 토픽의 마디(주입이면 그 분류의 목차부터가 아니라 그 토픽부터)
          let u = s.units.findIndex((x) => (x.kind === "read" || x.kind === "drill") && x.t >= t);
          if (u < 0) u = 0;
          // 분류의 첫 토픽이면 그 분류의 목차부터
          if (u > 0 && s.units[u - 1].kind === "intro" && s.units[u - 1].t === s.units[u].t) u--;
          pos = { u, k: 0 };
        }
      }
      s.mode = mode;
      s.on = mode;
      halt();
      setOn(mode);
      void holdScreen();
      play(pos.u, pos.k);
    },
    [plan, play, inView, holdScreen],
  );

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    setOk(true);
    window.speechSynthesis.getVoices(); // 목소리 목록을 미리 불러 둔다(처음엔 빈 목록을 주는 브라우저가 있다)
    try {
      const r = Number(window.localStorage.getItem(RATE_KEY));
      if (RATES.includes(r)) {
        st.current.rate = r;
        setRate(r);
      }
      const o = JSON.parse(window.localStorage.getItem(OPT_KEY) || "{}") as { rounds?: number; loop?: boolean };
      if (o.rounds === 1 || o.rounds === 2 || o.rounds === 3) {
        st.current.rounds = o.rounds;
        setRounds(o.rounds);
      }
      if (o.loop) {
        st.current.loop = true;
        setLoop(true);
      }
    } catch {
      /* 기본값 */
    }
    // 앞 과목을 듣다가 넘어왔으면 같은 방식으로 처음부터 이어 간다
    let auto: Mode | null = null;
    try {
      const a = window.sessionStorage.getItem(AUTO_KEY);
      if (a === "read" || a === "drill") auto = a;
      window.sessionStorage.removeItem(AUTO_KEY);
    } catch {
      /* 그냥 멈춘 채로 */
    }
    const t0 = auto ? setTimeout(() => start(auto as Mode, { u: 0, k: 0 }), 600) : undefined;
    // 다른 앱에 갔다 오면 읽기가 끊겨 있다 — 돌아오면 화면을 다시 붙잡고 그 자리부터 이어 읽는다
    const back = () => {
      if (document.visibilityState !== "visible" || !st.current.on) return;
      lock.current = null;
      void holdScreen();
      if (!window.speechSynthesis.speaking && !timer.current) {
        halt();
        play(st.current.u, st.current.k);
      }
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      if (t0) clearTimeout(t0);
      document.removeEventListener("visibilitychange", back);
      st.current.on = null;
      halt();
      freeScreen();
      marked.current?.classList.remove("say-now");
    };
  }, [start, play, holdScreen]);

  /** 앞·뒤 토픽으로 */
  const jump = (d: number) => {
    const s = st.current;
    const isTopic = (x: Unit) => x.kind === "read" || x.kind === "drill";
    let u = s.u;
    do u += d;
    while (u > 0 && u < s.units.length - 1 && !isTopic(s.units[u]));
    u = Math.max(0, Math.min(s.units.length - 1, u));
    if (s.on) start(s.on, { u, k: 0 });
  };
  const saveOpt = (o: { rounds: number; loop: boolean }) => {
    try {
      window.localStorage.setItem(OPT_KEY, JSON.stringify(o));
    } catch {
      /* 이번에만 적용 */
    }
  };
  const faster = () => {
    const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    st.current.rate = r;
    setRate(r);
    try {
      window.localStorage.setItem(RATE_KEY, String(r));
    } catch {
      /* 이번에만 적용 */
    }
    if (st.current.on) start(st.current.on, { u: st.current.u, k: st.current.k });
  };
  const moreRounds = () => {
    const r = (rounds % 3) + 1;
    st.current.rounds = r;
    setRounds(r);
    saveOpt({ rounds: r, loop });
  };
  const toggleLoop = () => {
    st.current.loop = !loop;
    setLoop(!loop);
    saveOpt({ rounds, loop: !loop });
  };

  if (!ok) return null;
  const btn = "grid h-10 min-w-10 place-items-center rounded-full px-2 text-[15px] font-bold text-white active:bg-white/20";
  return (
    <div className="fixed bottom-12 left-3 z-20 max-w-[calc(100vw-5.5rem)]">
      {on === "drill" && now && <p className="mb-1 ml-2 max-w-full truncate text-[11px] font-semibold text-slate-600">🔁 {now}</p>}
      <div className="flex items-center gap-0.5 rounded-full bg-slate-900/90 p-1 shadow-lg backdrop-blur">
        {on ? (
          <>
            <button type="button" onClick={() => jump(-1)} aria-label="앞 토픽" className={btn}>
              ⏮
            </button>
            <button type="button" onClick={stop} aria-label="멈춤" className={`${btn} bg-white/15`}>
              ⏸
            </button>
            <button type="button" onClick={() => jump(1)} aria-label="다음 토픽" className={btn}>
              ⏭
            </button>
            <button type="button" onClick={faster} aria-label="빠르기" className={`${btn} text-[13px]`}>
              {rate}×
            </button>
            {on === "drill" && (
              <>
                <button type="button" onClick={moreRounds} aria-label="토픽마다 되풀이 횟수(다음 토픽부터)" className={`${btn} text-[13px]`}>
                  {rounds}번
                </button>
                <button type="button" onClick={toggleLoop} aria-pressed={loop} aria-label="이 분류만 되풀이" className={`${btn} ${loop ? "bg-amber-500" : ""}`}>
                  🔂
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <button type="button" onClick={() => start("drill")} className={`${btn} gap-1.5 bg-amber-500 px-4`}>
              🔁 <span className="text-[14px]">{warn || "주입식"}</span>
            </button>
            <button type="button" onClick={() => start("read")} className={`${btn} gap-1.5 px-3`}>
              🎧 <span className="text-[14px]">읽기</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
