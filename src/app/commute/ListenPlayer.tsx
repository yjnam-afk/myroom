"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * 듣기 — 읽기 화면의 글을 소리로. 두 가지다.
 *
 * 📖 읽기(2026-11-29 "하루종일 듣도록 할 수 있을까"): 화면의 글을 토픽 차례대로 한 번씩 읽는다.
 *   읽을 곳은 읽기 화면(`[d]/page.tsx`)이 `data-say` 를 단 곳 — 값이 있으면 그 글자, 비면 그 자리의 글.
 *
 * 🔁 흘려듣기(같은 날 "아무생각없이 들어도 머리에 들어오게 … 반복 주입식" → "답안지에 도움될 듣기야?" → "나도 모르게 자연스럽게 뇌에 박히도록 계속 듣는 학습법"):
 *   처음엔 묻고 쉬는 식(「…은?」 쉼 「답」)·「1단락 / 2단락 / 하나씩 / 다시」 같은 말을 붙였는데, 그것은 시험이지 흘려듣기가 아니었다.
 *   지금은 **토픽마다 늘 똑같은 짧은 문장 한 묶음(카드)** 을 만들고, 그것이 **간격을 두고 여러 번 돌아오게** 한다. 묻지 않는다. 따라 할 것도 없다.
 *     카드(짧은 것) = 리드문 → 「○○은, 정의」 → 「특징은, …」 → 표마다 「△△은, 항목들」(+ 교재 두음) → 「결론은, 유형, 대상」. 들을 때마다 글자 하나 안 바뀐다.
 *     처음 만나는 토픽은 카드를 두 번 듣는다.
 *     그리고 새 토픽 하나가 끝날 때마다 **1 · 3 · 7 · 15개 앞의 토픽 카드가 한 번씩** 다시 나온다 — 한 토픽을 점점 벌어지는 간격으로 여섯 번쯤 듣는다.
 *   🔂 를 켜면 지금 분류(토픽 서너 개)만 계속 돈다.
 *   **분량**(2026-11-30 "다 읽어달라는거 아니었는데" — 표 항목 설명·개념도 틀·키워드·결론까지 다 읽고 있었다): 기본은 「핵심」 = 「○○은, 정의」 + 첫 표의 항목 이름(+ 교재 두음)뿐이다. 한 토픽 10초쯤.
 *     「보통」 = 리드문·정의·특징·표 전부의 항목 이름·결론, 「전부」 = 처음 한 번은 설명·개념도 틀·키워드까지. 단추로 바꾼다(기억).
 *   **목소리**(같은 날 "목소리가 왜 이래"): 기기의 한국어 목소리 가운데 맨 앞 것을 집어 썼는데, 아이폰·맥은 맨 앞이 로봇 같은 목소리(Eddy · Flo · Grandma …)다.
 *     이제 점수를 매겨 고른다(자연스러운 목소리 · 고품질 · Google · Yuna 먼저, 그 로봇 목소리는 맨 뒤). 🗣 단추로 다른 목소리로 바꿀 수 있다(기억).
 *   읽는 글은 답안지에 쓰는 것이다 — 리드문·짧은 정의·특징·표의 외울 이름과 설명·키워드(교재 서브노트), 개념도 틀·3단락(사용자의 돌려막기 시트). 지어 넣지 않는다.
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
/** 한 마디 — read: 읽기 화면 글 / new: 처음 듣는 토픽(긴 카드 + 짧은 카드) / again: 앞에서 들은 토픽의 짧은 카드. a = 이 마디가 딸린 새 토픽(화면 자리), groupStart = 그 분류의 첫 마디 */
type Unit = { kind: "read" | "new" | "again"; t: number; a: number; groupStart: number };
/** 다시 듣는 간격 — 새 토픽 하나가 끝날 때마다 이만큼 앞의 토픽을 한 번씩 */
const LAGS = [1, 3, 7, 15];

const RATE_KEY = "commute-listen-rate";
const VOICE_KEY = "commute-listen-voice";
const SIZES = ["핵심", "보통", "전부"];
/** 한국어 목소리를 좋은 것부터 — 아이폰·맥의 목록 맨 앞은 로봇 같은 목소리(Eloquence)라 맨 뒤로 보낸다 */
const voiceScore = (v: SpeechSynthesisVoice) => {
  const n = `${v.name} ${v.voiceURI}`;
  let p = 0;
  if (/natural|neural|online/i.test(n)) p += 50;
  if (/premium|프리미엄/i.test(n)) p += 40;
  if (/enhanced|고품질|향상/i.test(n)) p += 30;
  if (/siri/i.test(n)) p += 25;
  if (/google/i.test(n)) p += 20;
  if (/yuna|유나|sora|소라|minsu|민수|jian|지안/i.test(n)) p += 15;
  if (v.default) p += 5;
  if (/compact/i.test(n)) p -= 3;
  if (/heami/i.test(n)) p -= 10;
  if (/eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|eloquence/i.test(n)) p -= 100;
  return p;
};
const koVoices = () =>
  window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("ko"))
    .sort((a, b) => voiceScore(b) - voiceScore(a));
const OPT_KEY = "commute-listen-opt";
const AUTO_KEY = "commute-listen-auto";
const RATES = [0.8, 1, 1.2, 1.4, 1.7];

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
/** 표 이름 앞에 토픽 이름 — 다시 들을 때 무엇의 표인지 알게. 표 이름에 이미 들어 있으면 되풀이하지 않는다(「커널, 커널의 주요 역할」) */
const capOf = (name: string, cap: string) => (cap.replace(/\s/g, "").includes(name.replace(/\s/g, "")) ? cap : `${name} ${cap}`);

type Lock = { release: () => Promise<void> };

export default function ListenPlayer({ ids, groups, drill, nextHref }: { ids: string[]; groups: string[]; drill: Record<string, DrillTopic>; nextHref: string }) {
  const router = useRouter();
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState<Mode | null>(null);
  const [rate, setRate] = useState(1);
  const [size, setSize] = useState(0);
  const [voiceName, setVoiceName] = useState("");
  const [tip, setTip] = useState("");
  const [loop, setLoop] = useState(false);
  const [warn, setWarn] = useState("");
  const [now, setNow] = useState("");
  /** 늦게 불리는 콜백이 옛 값을 보지 않게 — 지금 상태는 여기 둔다 */
  const st = useRef({ on: null as Mode | null, units: [] as Unit[], steps: [] as Step[], u: 0, k: 0, rate: 1, size: 0, voice: "", loop: false, token: 0, mode: "read" as Mode });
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

  /** 차례표 — 읽기는 토픽마다 하나. 흘려듣기는 새 토픽 → 1·3·7·15개 앞 토픽의 짧은 카드 */
  const plan = useCallback(
    (mode: Mode): Unit[] => {
      if (mode === "read") return ids.map((_, t) => ({ kind: "read" as const, t, a: t, groupStart: t }));
      const out: Unit[] = [];
      const seq = ids.map((_, t) => t).filter((t) => !!drill[ids[t]]);
      let groupStart = 0;
      seq.forEach((t, i) => {
        if (i === 0 || groups[t] !== groups[seq[i - 1]]) groupStart = out.length;
        out.push({ kind: "new", t, a: t, groupStart });
        for (const lag of LAGS) if (i - lag >= 0) out.push({ kind: "again", t: seq[i - lag], a: t, groupStart });
      });
      return out;
    },
    [ids, groups, drill],
  );

  /** 한 마디에서 읽을 것 */
  const stepsOf = useCallback(
    (u: Unit): Step[] => {
      const sec = document.getElementById(ids[u.t]);
      if (u.kind === "read") return sec ? Array.from(sec.querySelectorAll<HTMLElement>("[data-say]")).map((el) => ({ say: clean(el.dataset.say || el.textContent || ""), el })) : [];
      // 흘려듣기 — 카드. 짧은 카드는 들을 때마다 글자가 같아야 한다(같은 문장이 되풀이돼야 귀에 남는다)
      const d = drill[ids[u.t]];
      const name = core(d.n);
      const head = u.kind === "new" ? sec?.querySelector<HTMLElement>("h3") ?? null : null; // 다시 듣는 토픽은 화면을 옮기지 않는다
      /** level 0 핵심(정의 + 첫 표 항목) · 1 보통(리드문·특징·표 전부·결론) · 2 전부(+ 설명·개념도 틀·키워드) */
      const card = (level: number): Step[] => {
        const one: Step[] = [];
        if (level >= 1) one.push({ say: `${d.h ? clean(core(d.h)) : name}.`, el: head });
        one.push({ say: `${name}${josa(name, "은", "는")}, ${clean(d.d)}.`, el: head });
        for (const [cn, cd] of d.c) one.push({ say: `${core(cn)}${josa(core(cn), "은", "는")}, ${clean(cd)}.`, el: head });
        if (level >= 1 && d.f.length) one.push({ say: `특징은, ${d.f.map(clean).join(", ")}.`, el: head });
        if (level >= 2 && d.e?.[0]) one.push({ say: `개념도는 ${clean(d.e[0])} 틀.`, el: head });
        for (const [cap, names, mn, descs] of level >= 1 ? d.l : d.l.slice(0, 1)) {
          const c = clean(cap);
          one.push({ say: `${capOf(name, c)}${josa(c, "은", "는")}, ${list(names)}.`, el: head });
          if (level >= 2 && descs?.some(Boolean)) names.forEach((nm, i) => descs[i] && one.push({ say: `${core(nm)}, ${clean(descs[i])}.`, el: head }));
          if (mn) one.push({ say: `두음, ${mn}.`, el: head });
        }
        if (level >= 2 && d.k.length) one.push({ say: `키워드는, ${list(d.k)}.`, el: head });
        if (level >= 1 && d.e) one.push({ say: `결론은 ${clean(d.e[1])}${d.e[2] ? `, ${clean(d.e[2])}` : ""}.`, el: head });
        one.push({ wait: 900 });
        return one;
      };
      const size = st.current.size;
      const base = Math.min(size, 1);
      if (u.kind === "again") return card(base);
      // 처음 듣는 토픽 — 두 번(「전부」는 긴 것 한 번 + 보통 한 번)
      return [...card(size), ...card(base)];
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
        if (k === 0 && s.units[u].kind !== "again") document.getElementById(ids[s.units[u].t])?.scrollIntoView({ block: "start", behavior: "smooth" });
        const un = s.units[u];
        setNow(un.kind === "again" ? `↺ ${drill[ids[un.t]]?.n ?? ""}` : drill[ids[un.t]]?.n ?? "");
      }
      s.u = u;
      s.k = k;
      if (k >= s.steps.length) {
        // 한 분류만 되풀이 — 그 분류의 마지막 마디가 끝나면 그 분류 처음으로
        const un = s.units[u];
        if (s.loop && s.mode === "drill" && (u + 1 >= s.units.length || s.units[u + 1].groupStart !== un.groupStart)) {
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
      const vs = koVoices();
      const voice = vs.find((v) => v.name === s.voice) ?? vs[0];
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
        if (same && s.units[s.u] && s.units[s.u].a === t) pos = { u: s.u, k: s.k };
        else {
          let u = s.units.findIndex((x) => x.kind !== "again" && x.t >= t);
          if (u < 0) u = 0;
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
      const o = JSON.parse(window.localStorage.getItem(OPT_KEY) || "{}") as { size?: number; loop?: boolean };
      if (o.size === 1 || o.size === 2) {
        st.current.size = o.size;
        setSize(o.size);
      }
      const vn = window.localStorage.getItem(VOICE_KEY) || "";
      st.current.voice = vn;
      setVoiceName(vn);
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
    const isTopic = (x: Unit) => x.kind !== "again";
    let u = s.u;
    do u += d;
    while (u > 0 && u < s.units.length - 1 && !isTopic(s.units[u]));
    u = Math.max(0, Math.min(s.units.length - 1, u));
    if (s.on) start(s.on, { u, k: 0 });
  };
  const saveOpt = (o: { size: number; loop: boolean }) => {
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
  const nextSize = () => {
    const z = (size + 1) % SIZES.length;
    st.current.size = z;
    setSize(z);
    saveOpt({ size: z, loop });
    setTip(["핵심 — 정의와 첫 표 항목만", "보통 — 특징·표 전부·결론까지", "전부 — 처음 한 번은 설명·키워드까지"][z]);
  };
  /** 다른 한국어 목소리로 — 한 마디 들려준다 */
  const nextVoice = () => {
    const vs = koVoices();
    if (vs.length <= 1) {
      setTip(vs.length ? `이 기기의 한국어 목소리는 하나뿐입니다(${vs[0].name})` : "이 기기에 한국어 목소리가 없습니다");
      return;
    }
    const cur = vs.findIndex((v) => v.name === (voiceName || vs[0].name));
    const v = vs[(cur + 1) % vs.length];
    st.current.voice = v.name;
    setVoiceName(v.name);
    try {
      window.localStorage.setItem(VOICE_KEY, v.name);
    } catch {
      /* 이번에만 적용 */
    }
    setTip(`목소리 ${((cur + 1) % vs.length) + 1} / ${vs.length} · ${v.name}`);
    window.speechSynthesis.cancel();
    const ut = new SpeechSynthesisUtterance("이 목소리로 읽습니다.");
    ut.lang = "ko-KR";
    ut.rate = rate;
    ut.voice = v;
    keep.current = ut;
    window.speechSynthesis.speak(ut);
  };
  const toggleLoop = () => {
    st.current.loop = !loop;
    setLoop(!loop);
    saveOpt({ size, loop: !loop });
  };

  if (!ok) return null;
  const btn = "grid h-10 min-w-10 place-items-center rounded-full px-2 text-[15px] font-bold text-white active:bg-white/20";
  return (
    <div className="fixed bottom-12 left-3 z-20 max-w-[calc(100vw-5.5rem)]">
      {on === "drill" && now ? (
        <p className="mb-1 ml-2 max-w-full truncate text-[11px] font-semibold text-slate-600">🔁 {now}</p>
      ) : (
        !on && tip && <p className="mb-1 ml-2 max-w-full truncate text-[11px] font-semibold text-slate-600">{tip}</p>
      )}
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
                <button type="button" onClick={nextSize} aria-label="읽는 분량(다음 토픽부터)" className={`${btn} text-[13px]`}>
                  {SIZES[size]}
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
              🔁 <span className="text-[14px]">{warn || "흘려듣기"}</span>
            </button>
            <button type="button" onClick={() => start("read")} className={`${btn} gap-1.5 px-3`}>
              🎧 <span className="text-[14px]">읽기</span>
            </button>
            <button type="button" onClick={nextSize} aria-label="흘려듣기 분량" className={`${btn} text-[13px]`}>
              {SIZES[size]}
            </button>
            <button type="button" onClick={nextVoice} aria-label="목소리 바꾸기" className={btn}>
              🗣
            </button>
          </>
        )}
      </div>
    </div>
  );
}
