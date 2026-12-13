"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import PeerAnswers from "@/components/PeerAnswers";
import MyNotes from "@/components/MyNotes";
import { explainHref } from "@/lib/links";
import type { DailyQuestion, DailySet } from "@/lib/dailyData";

/**
 * 매일 5문제 화면. 문제를 보고 → 종이 답안지에 쓰고 → 「다 썼다」를 눌러야 풀이(해설집·모범답안)가 열린다.
 * 기록은 이 브라우저 localStorage(`daily-v1`)에만 남는다: 날짜마다 문항별 결과(ok 썼다 · no 못 썼다)와 바꾼 문제.
 */
const KEY = "daily-v1";
type Mark = "ok" | "no";
type DayLog = { s?: Record<string, Mark>; swap?: Record<string, number> };
type Store = Record<string, DayLog>;

const load = (): Store => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") as Store;
  } catch {
    return {};
  }
};
const save = (s: Store) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 저장이 막힌 브라우저 — 화면은 그대로 쓴다 */
  }
};

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shift = (date: string, by: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return ymd(new Date(y, m - 1, d + by));
};
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const dayLabel = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일 (${WEEK[new Date(y, m - 1, d).getDay()]})`;
};

/** 그날 5문제를 전부 「썼다」로 끝낸 날이 오늘(아직이면 어제)부터 며칠 이어졌나 */
function streakOf(store: Store, today: string): number {
  const full = (date: string) => Object.values(store[date]?.s ?? {}).filter((v) => v === "ok").length >= 5;
  let d = full(today) ? today : shift(today, -1);
  let n = 0;
  while (full(d)) {
    n++;
    d = shift(d, -1);
  }
  return n;
}

const cache = new Map<string, DailySet>();

const SPEC = {
  "1": { name: "1교시형", pts: 10, min: 10, page: "1쪽" },
  "2": { name: "2교시형", pts: 25, min: 25, page: "3쪽" },
} as const;
const NUM = ["①", "②", "③", "④", "⑤"];

const FREQ_BADGE = { 상: "bg-red-100 text-red-700", 중: "bg-orange-100 text-orange-700", 하: "bg-slate-100 text-slate-500" } as const;
const PRIO_BADGE = {
  상: "bg-violet-100 text-violet-700",
  중: "bg-indigo-50 text-indigo-600",
  하: "bg-slate-100 text-slate-500",
  "교재 밖": "bg-slate-50 text-slate-400",
} as const;

export default function DailyClient() {
  const [today, setToday] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [set, setSet] = useState<DailySet | null>(null);
  const [err, setErr] = useState(false);
  const [store, setStore] = useState<Store>({});

  useEffect(() => {
    const t = ymd(new Date());
    setToday(t);
    setDate(t);
    setStore(load());
  }, []);

  useEffect(() => {
    if (!date) return;
    const hit = cache.get(date);
    if (hit) {
      setSet(hit);
      setErr(false);
      return;
    }
    let dead = false;
    setSet(null);
    setErr(false);
    fetch(`/api/daily?d=${date}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: DailySet) => {
        if (dead) return;
        cache.set(date, j);
        setSet(j);
      })
      .catch(() => !dead && setErr(true));
    return () => {
      dead = true;
    };
  }, [date]);

  const log: DayLog = (date && store[date]) || {};
  const update = useCallback(
    (fn: (d: DayLog) => DayLog) => {
      if (!date) return;
      setStore((prev) => {
        const next = { ...prev, [date]: fn(prev[date] ?? {}) };
        save(next);
        return next;
      });
    },
    [date],
  );

  /** 칸마다 지금 보이는 문제 — 바꿨으면 바꿔 풀 문제 */
  const slots = useMemo(() => {
    if (!set) return [];
    return set.main.map((q, i) => {
      const k = log.swap?.[String(i)];
      const pool = set.spare.filter((s) => s.type === q.type);
      return { q: k != null && pool[k] ? pool[k] : q, swapped: k != null && !!pool[k] };
    });
  }, [set, log.swap]);

  const marks = log.s ?? {};
  const wrote = slots.filter((s) => marks[s.q.id] === "ok").length;
  const gaveUp = slots.filter((s) => marks[s.q.id] === "no").length;
  const streak = today ? streakOf(store, today) : 0;

  const swap = (i: number) => {
    if (!set) return;
    const type = set.main[i].type;
    const pool = set.spare.filter((s) => s.type === type);
    const used = new Set(
      set.main.map((m, j) => (m.type === type ? log.swap?.[String(j)] : undefined)).filter((v) => v != null),
    );
    const k = pool.findIndex((_, idx) => !used.has(idx));
    if (k < 0) return;
    update((d) => ({ ...d, swap: { ...(d.swap ?? {}), [String(i)]: k } }));
  };
  const canSwap = (i: number) => {
    if (!set || log.swap?.[String(i)] != null) return false;
    const type = set.main[i].type;
    const pool = set.spare.filter((s) => s.type === type);
    const used = set.main.filter((m, j) => m.type === type && log.swap?.[String(j)] != null).length;
    return used < pool.length;
  };
  const mark = (id: string, v: Mark | null) =>
    update((d) => {
      const s = { ...(d.s ?? {}) };
      if (v) s[id] = v;
      else delete s[id];
      return { ...d, s };
    });

  const isToday = date === today;
  const week = today ? Array.from({ length: 7 }, (_, i) => shift(today, i - 6)) : [];

  return (
    <div>
      <PageHeader
        title="🔥 매일 5문제"
        desc="하루 1교시형 4문제 + 2교시형 1문제. 답안지에 직접 쓰고, 다 쓴 뒤에만 풀이를 본다."
        up={[
          { href: "/bank", label: "🏦 문제은행" },
          { href: "/exam", label: "📜 기출문제" },
        ]}
      />

      <section className="mb-5 rounded-2xl bg-slate-900 p-4 text-white shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => date && setDate(shift(date, -1))}
              className="rounded-lg border border-white/20 px-2.5 py-1 text-sm hover:bg-white/10"
              aria-label="전날 문제"
            >
              ←
            </button>
            <div className="min-w-[9.5rem] text-center">
              <div className="text-lg font-black">{date ? dayLabel(date) : " "}</div>
              <div className="text-[11px] text-amber-300">{isToday ? "오늘 몫" : "지난 날 몫"}</div>
            </div>
            <button
              onClick={() => date && today && date < today && setDate(shift(date, 1))}
              disabled={!date || !today || date >= today}
              className="rounded-lg border border-white/20 px-2.5 py-1 text-sm hover:bg-white/10 disabled:opacity-30"
              aria-label="다음 날 문제"
            >
              →
            </button>
            {!isToday && today && (
              <button onClick={() => setDate(today)} className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-slate-900">
                오늘로
              </button>
            )}
          </div>
          <div className="text-right">
            <div className="text-2xl font-black text-amber-300">
              {wrote} <span className="text-sm font-bold text-white/70">/ 5 썼다</span>
            </div>
            <div className="text-[11px] text-white/70">
              {streak > 0 ? `🔥 ${streak}일 연속 5문제` : "연속 기록 0일 — 오늘부터 쌓아라"}
            </div>
          </div>
        </div>
        <div className="mt-3 flex gap-1.5">
          {slots.map((s, i) => {
            const m = marks[s.q.id];
            return (
              <div
                key={i}
                className={`h-2 flex-1 rounded-full ${m === "ok" ? "bg-amber-400" : m === "no" ? "bg-red-500" : "bg-white/15"}`}
                title={`${NUM[i]} ${m === "ok" ? "썼다" : m === "no" ? "못 썼다" : "아직"}`}
              />
            );
          })}
        </div>
        <p className="mt-3 text-sm font-bold text-amber-200">
          {wrote >= 5
            ? "오늘 몫 끝. 내일도 똑같이 한다."
            : wrote + gaveUp >= 5
              ? `못 쓴 ${gaveUp}문제는 풀이를 덮고 다시 써라. 본 것과 쓴 것은 다르다.`
              : isToday
                ? "풀이 먼저 열면 안 쓴 것이다. 종이 꺼내고 시간 재라."
                : "밀린 날이다. 오늘 몫부터 끝내고 와라."}
        </p>
        {week.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-white/60">
            <span>최근 7일</span>
            {week.map((d) => {
              const n = Object.values(store[d]?.s ?? {}).filter((v) => v === "ok").length;
              return (
                <button
                  key={d}
                  onClick={() => setDate(d)}
                  className={`rounded-md px-1.5 py-0.5 font-bold ${
                    d === date ? "ring-1 ring-amber-300" : ""
                  } ${n >= 5 ? "bg-amber-400 text-slate-900" : n > 0 ? "bg-white/20 text-white" : "bg-white/5 text-white/50"}`}
                  title={`${dayLabel(d)} — ${n}/5`}
                >
                  {Number(d.slice(8))}일 {n}/5
                </button>
              );
            })}
          </div>
        )}
      </section>

      {err && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          문제를 받지 못했어요. 통신 상태를 보고 다시 열어 주세요.
        </p>
      )}
      {!set && !err && <p className="p-6 text-center text-sm text-slate-400">오늘 문제를 가져오는 중…</p>}

      {slots.map((s, i) => (
        <QuestionCard
          key={`${date}-${s.q.id}`}
          no={i}
          q={s.q}
          swapped={s.swapped}
          mark={marks[s.q.id]}
          onMark={(v) => mark(s.q.id, v)}
          onSwap={canSwap(i) ? () => swap(i) : undefined}
        />
      ))}

      {set && (
        <p className="mt-6 text-xs leading-relaxed text-slate-400">
          문제는 문제은행에서 해설집·모범답안이 직접 걸려 있고, 다음 본시험 출제 가능성이 높은 토픽(위 200개 — 최근 1년 모의·파이널 · 기출 누적 ·
          직전 회차 · 교재 중요도로 매긴 순위)의 것만 낸다(1교시형 {set.pool.one}문제 ·
          2교시형 {set.pool.two}문제 가운데). 같은 날짜에는 어느 기기에서 열어도 같은 문제다. 기록은 이 브라우저에만 남는다.
        </p>
      )}
    </div>
  );
}

function Timer({ minutes }: { minutes: number }) {
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [stopped, setStopped] = useState<number | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (start == null || stopped != null) return;
    setNow(Date.now());
    tick.current = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, [start, stopped]);
  if (start == null)
    return (
      <button
        onClick={() => setStart(Date.now())}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:border-brand-400"
      >
        ⏱ {minutes}분 재기
      </button>
    );
  const used = Math.max(0, Math.floor(((stopped ?? now) - start) / 1000));
  const left = minutes * 60 - used;
  const over = left < 0;
  const abs = Math.abs(left);
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`rounded-lg px-3 py-1.5 font-mono text-sm font-bold ${
          over ? "bg-red-600 text-white" : "bg-slate-900 text-amber-300"
        }`}
      >
        {over ? "초과 +" : "남은 "}
        {pad(Math.floor(abs / 60))}:{pad(abs % 60)}
      </span>
      {stopped == null ? (
        <button onClick={() => setStopped(Date.now())} className="text-xs text-slate-500 underline">
          멈춤
        </button>
      ) : (
        <button
          onClick={() => {
            setStart(null);
            setStopped(null);
          }}
          className="text-xs text-slate-500 underline"
        >
          다시
        </button>
      )}
    </span>
  );
}

function QuestionCard({
  no,
  q,
  swapped,
  mark,
  onMark,
  onSwap,
}: {
  no: number;
  q: DailyQuestion;
  swapped: boolean;
  mark?: Mark;
  onMark: (v: Mark | null) => void;
  onSwap?: () => void;
}) {
  const spec = SPEC[q.type];
  const open = mark != null;
  const solutions = q.same.length;
  return (
    <section
      className={`mb-4 overflow-hidden rounded-2xl border-2 bg-white shadow-sm ${
        mark === "ok" ? "border-amber-400" : mark === "no" ? "border-red-300" : "border-slate-200"
      }`}
    >
      <div className={`flex flex-wrap items-center gap-2 px-4 py-2 ${q.type === "2" ? "bg-slate-900 text-white" : "bg-slate-100"}`}>
        <h2 className="text-sm font-black">
          {NUM[no]} {spec.name}
        </h2>
        <span className={`text-[11px] ${q.type === "2" ? "text-amber-300" : "text-slate-500"}`}>
          {spec.pts}점 · {spec.page} · {spec.min}분
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-1">
          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${q.type === "2" ? "bg-white/15 text-white" : "bg-white text-slate-600"}`}>
            {q.category}
          </span>
          {q.odds && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${q.odds.tier === "상" ? "bg-amber-400 text-amber-950" : "bg-amber-100 text-amber-800"}`}
              title={`${q.odds.round}회 출제 가능성 — ${q.odds.topic} ${q.odds.rank}위`}
            >
              🎯 {q.odds.round}회 {q.odds.tier} · {q.odds.rank}위
            </span>
          )}
          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${PRIO_BADGE[q.prio]}`}>
            {q.prio === "교재 밖" ? "교재 밖 토픽" : `중요도 ${q.prio}`}
          </span>
          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${FREQ_BADGE[q.tier]}`}>
            빈출 {q.tier}
            {q.freq > 0 ? ` · ${q.freq}회` : ""}
          </span>
        </span>
      </div>

      <div className="px-4 py-4">
        <p className="whitespace-pre-wrap text-[15px] font-semibold leading-relaxed text-slate-900">{q.text}</p>
        <p className="mt-2 text-[11px] text-slate-400">
          {q.round} {q.period}
          {swapped ? " · 바꾼 문제" : ""}
        </p>

        {!open && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Timer minutes={spec.min} />
            <button
              onClick={() => onMark("ok")}
              className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-brand-800"
            >
              ✍️ 다 썼다 — 풀이 보기
            </button>
            <button
              onClick={() => onMark("no")}
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
            >
              못 썼다 — 풀이 보기
            </button>
            {onSwap && (
              <button onClick={onSwap} className="ml-auto text-xs text-slate-400 underline hover:text-slate-600">
                🔄 다른 문제로
              </button>
            )}
          </div>
        )}

        {open && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  mark === "ok" ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-700"
                }`}
              >
                {mark === "ok" ? "✍️ 썼다" : "✗ 못 썼다"}
              </span>
              {mark === "no" && (
                <button
                  onClick={() => onMark("ok")}
                  className="rounded-lg bg-brand-700 px-3 py-1 text-xs font-bold text-white hover:bg-brand-800"
                >
                  풀이 덮고 다시 썼다
                </button>
              )}
              <button onClick={() => onMark(null)} className="text-xs text-slate-400 underline hover:text-slate-600">
                풀이 닫기(기록 지움)
              </button>
            </div>

            <h3 className="mb-2 text-sm font-bold text-slate-800">📖 풀이</h3>
            <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
              {q.template && (
                <Link
                  href={explainHref(q.template)}
                  prefetch={false}
                  className="rounded-md border border-brand-300 bg-brand-50 px-2.5 py-1 font-semibold text-brand-800 hover:bg-brand-100"
                >
                  📝 답안지 템플릿 — {q.template}
                </Link>
              )}
              {q.chips
                .filter((c) => c !== q.template)
                .map((c) => (
                  <Link
                    key={c}
                    href={explainHref(c)}
                    prefetch={false}
                    className="rounded-full border border-slate-200 px-2 py-[3px] text-slate-600 hover:border-brand-400 hover:text-brand-700"
                  >
                    💡 {c}
                  </Link>
                ))}
            </div>
            <p className="mb-2 text-xs text-slate-500">
              🎯 표시가 이 문제의 해설집·모범답안이다({solutions}편). 내 답안지와 목차·개념도·표를 나란히 놓고 빠진 것을 빨갛게 적어라.
            </p>
            <PeerAnswers items={q.answers} want={q.period} same={q.same} />
            {q.notes.length > 0 && (
              <div className="mt-3">
                <MyNotes items={q.notes} />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
