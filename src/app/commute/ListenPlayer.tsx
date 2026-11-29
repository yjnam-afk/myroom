"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * 듣기 — 읽기 화면의 글을 토픽 차례대로 소리 내어 읽는다(2026-11-29 "하루종일 듣도록 할 수 있을까").
 *
 * 브라우저에 든 읽어 주기(Web Speech — speechSynthesis)를 쓴다. 소리 파일을 만들지 않으므로 글을 고치면 바로 그 글을 읽는다.
 * 읽을 글은 화면에서 가져온다 — 읽기 화면(`[d]/page.tsx`)이 `data-say` 를 단 곳만, 토픽(section) 안에서 위에서 아래로.
 * 값이 있으면 그 글자를, 비어 있으면 그 자리의 글을 읽는다. 서브 토픽·꼬리·링크 줄은 읽지 않는다.
 *
 * - 한 과목이 끝나면 다음 과목으로 넘어가 이어서 읽는다(13과목을 돌고 처음으로 — 멈출 때까지).
 * - **휴대폰은 화면이 꺼지면 읽기가 멈춘다**(브라우저 제약). 그래서 듣는 동안 화면이 꺼지지 않게 붙잡아 둔다(Wake Lock). 다른 앱으로 가거나 화면을 직접 끄면 멈추고, 돌아오면 그 줄부터 다시 읽는다.
 *   화면을 끈 채로 들으려면 소리 파일(mp3)을 미리 만들어 두어야 한다 — 아직 없다.
 * - 멈춤은 그 줄을 기억해 두었다가 그 줄 처음부터 다시 읽는다(브라우저의 일시정지는 기기마다 달라 쓰지 않는다).
 */
const RATE_KEY = "commute-listen-rate";
const AUTO_KEY = "commute-listen-auto";
const RATES = [0.8, 1, 1.2, 1.4, 1.7];

/** 읽기 좋게 — 화면 기호를 쉼으로 */
const clean = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .replace(/\s[—–-]\s/g, ", ")
    .replace(/[·•|]/g, ", ")
    .replace(/→/g, ", 다음 ")
    .replace(/↔/g, ", 반대로 ")
    .replace(/[*_`「」『』\[\]]/g, " ")
    .replace(/\s+,/g, ",")
    .trim();

type Lock = { release: () => Promise<void> };

export default function ListenPlayer({ ids, nextHref }: { ids: string[]; nextHref: string }) {
  const router = useRouter();
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState(false);
  const [rate, setRate] = useState(1);
  const [warn, setWarn] = useState("");
  /** 늦게 불리는 콜백이 옛 값을 보지 않게 — 지금 상태는 여기 둔다 */
  const st = useRef({ on: false, t: 0, e: 0, rate: 1, token: 0, started: 0 });
  const keep = useRef<SpeechSynthesisUtterance | null>(null);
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

  const say = useCallback(
    (t: number, e: number) => {
      const s = st.current;
      if (!s.on) return;
      if (t >= ids.length) {
        // 과목 끝 — 다음 과목으로 넘어가 이어서 읽는다
        try {
          window.sessionStorage.setItem(AUTO_KEY, "1");
        } catch {
          /* 못 적으면 다음 과목에서 단추를 한 번 누르면 된다 */
        }
        router.push(nextHref);
        return;
      }
      const sec = document.getElementById(ids[t]);
      const els = sec ? Array.from(sec.querySelectorAll<HTMLElement>("[data-say]")) : [];
      if (e >= els.length) {
        say(t + 1, 0);
        return;
      }
      const el = els[e];
      s.t = t;
      s.e = e;
      const text = clean(el.dataset.say || el.textContent || "");
      if (!text) {
        say(t, e + 1);
        return;
      }
      mark(el);
      const r = el.getBoundingClientRect();
      if (e === 0) sec?.scrollIntoView({ block: "start", behavior: "smooth" });
      else if (r.top < 90 || r.bottom > window.innerHeight - 140) el.scrollIntoView({ block: "center", behavior: "smooth" });
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ko-KR";
      u.rate = s.rate;
      const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("ko"));
      if (voice) u.voice = voice;
      const token = ++s.token;
      const next = () => {
        if (st.current.token === token && st.current.on) say(t, e + 1);
      };
      u.onstart = () => {
        st.current.started = Date.now();
        setWarn("");
      };
      u.onend = next;
      u.onerror = (ev) => {
        if (ev.error === "interrupted" || ev.error === "canceled") return;
        if (ev.error === "not-allowed") {
          // 손으로 누르지 않고 시작하려 했다(과목이 바뀐 직후의 아이폰 등) — 단추를 한 번 눌러 달라고 한다
          st.current.on = false;
          setOn(false);
          mark(null);
          setWarn("▶ 를 한 번 눌러 주세요");
          return;
        }
        next();
      };
      keep.current = u; // 읽는 도중에 지워지면 끝났다는 신호가 안 오는 브라우저가 있다
      window.speechSynthesis.speak(u);
    },
    [ids, nextHref, router],
  );

  const stop = useCallback(() => {
    st.current.on = false;
    st.current.token++;
    window.speechSynthesis.cancel();
    setOn(false);
    freeScreen();
    mark(null);
  }, []);

  /** from 이 없으면 지금 화면에 보이는 토픽부터(멈췄다 다시 켜면 멈춘 줄부터) */
  const start = useCallback(
    (from?: { t: number; e: number }) => {
      let at = from;
      if (!at) {
        const line = window.innerHeight / 3;
        let i = 0;
        ids.forEach((id, k) => {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top <= line) i = k;
        });
        at = i === st.current.t && st.current.started ? { t: i, e: st.current.e } : { t: i, e: 0 };
      }
      st.current.on = true;
      st.current.token++;
      window.speechSynthesis.cancel();
      setOn(true);
      void holdScreen();
      say(at.t, at.e);
    },
    [ids, say, holdScreen],
  );

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    setOk(true);
    window.speechSynthesis.getVoices(); // 목소리 목록을 미리 불러 둔다(처음엔 빈 목록을 주는 브라우저가 있다)
    let r = 1;
    try {
      const saved = Number(window.localStorage.getItem(RATE_KEY));
      if (RATES.includes(saved)) r = saved;
    } catch {
      /* 기본 빠르기 */
    }
    st.current.rate = r;
    setRate(r);
    // 앞 과목을 듣다가 넘어왔으면 처음부터 이어서 읽는다
    let auto = false;
    try {
      auto = window.sessionStorage.getItem(AUTO_KEY) === "1";
      window.sessionStorage.removeItem(AUTO_KEY);
    } catch {
      /* 그냥 멈춘 채로 */
    }
    const timer = auto ? setTimeout(() => start({ t: 0, e: 0 }), 600) : undefined;
    // 다른 앱에 갔다 오면 읽기가 끊겨 있다 — 돌아오면 화면을 다시 붙잡고 그 줄부터 이어 읽는다
    const back = () => {
      if (document.visibilityState !== "visible" || !st.current.on) return;
      lock.current = null;
      void holdScreen();
      if (!window.speechSynthesis.speaking) {
        st.current.token++;
        say(st.current.t, st.current.e);
      }
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
      st.current.on = false;
      st.current.token++;
      window.speechSynthesis.cancel();
      freeScreen();
      marked.current?.classList.remove("say-now");
    };
  }, [start, say, holdScreen]);

  const jump = (d: number) => {
    const t = Math.max(0, Math.min(ids.length - 1, st.current.t + d));
    start({ t, e: 0 });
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
    if (st.current.on) start({ t: st.current.t, e: st.current.e });
  };

  if (!ok) return null;
  const btn = "grid h-10 min-w-10 place-items-center rounded-full px-2 text-[15px] font-bold text-white active:bg-white/20";
  return (
    <div className="fixed bottom-12 left-3 z-20 flex items-center gap-0.5 rounded-full bg-slate-900/90 p-1 shadow-lg backdrop-blur">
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
        </>
      ) : (
        <button type="button" onClick={() => start()} className={`${btn} gap-1.5 px-4`}>
          🎧 <span className="text-[14px]">{warn || "듣기"}</span>
        </button>
      )}
    </div>
  );
}
