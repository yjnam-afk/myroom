"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import PeerAnswers from "@/components/PeerAnswers";
import MyNotes from "@/components/MyNotes";
import { explainHref } from "@/lib/links";
import { DOMAINS } from "@/lib/domains";
import type { DailyQuestion, DailySet, DailyDomain } from "@/lib/dailyData";

/**
 * 매일 5문제 화면. 과목을 고르면 그 과목 문제만 5개(1교시형 4 + 2교시형 1)씩 차례대로 나온다
 * (2026-12-13 "매일 5문제는 도메인별로"). 문제를 보고 → 종이 답안지에 쓰고 → 「다 썼다」를 눌러야 풀이가 열린다.
 *
 * 기록은 이 브라우저 localStorage(`daily-v2`)에만 남는다: 과목 → 묶음 번호 → 문항별 결과(ok 썼다 · no 못 썼다) · 바꾼 문제 ·
 * 처음 손댄 날(d) · 다섯 칸을 다 채운 날(done). 과목마다 진도가 따로다 — 끝낸 묶음 다음 것이 다음 날 나온다.
 */
const KEY = "daily-v2";
const MIX = "ALL";
type Mark = "ok" | "no";
type SetLog = { d: string; done?: string; s?: Record<string, Mark>; swap?: Record<string, number> };
type Logs = Record<string, SetLog>;
type Store = { dom?: string; sets: Record<string, Logs> };

const load = (): Store => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}") as Partial<Store>;
    return { dom: v.dom, sets: v.sets ?? {} };
  } catch {
    return { sets: {} };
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

/** 손댄 묶음 가운데 가장 뒤 번호(없으면 -1) */
const hiOf = (logs: Logs | undefined) => Object.keys(logs ?? {}).reduce((m, k) => Math.max(m, Number(k)), -1);
/** 오늘 풀 묶음 — 끝낸 묶음이 어제까지 것이면 그다음, 덜 끝냈거나 오늘 끝낸 것이면 그 묶음 */
function curOf(logs: Logs | undefined, today: string): number {
  const hi = hiOf(logs);
  if (hi < 0) return 0;
  const done = logs![String(hi)].done;
  return done && done < today ? hi + 1 : hi;
}
/** 열어 볼 수 있는 가장 뒤 묶음 — 마지막 묶음을 끝냈으면 그다음까지 */
function lastOf(logs: Logs | undefined): number {
  const hi = hiOf(logs);
  if (hi < 0) return 0;
  return logs![String(hi)].done ? hi + 1 : hi;
}
const doneCount = (logs: Logs | undefined) => Object.values(logs ?? {}).filter((l) => l.done).length;
const allLogs = (store: Store) => Object.values(store.sets).flatMap((l) => Object.values(l));
/** 그날 다섯 칸을 다 채운 묶음 수 */
const setsOn = (store: Store, date: string) => allLogs(store).filter((l) => l.done === date).length;
/** 그날 5문제를 전부 「썼다」로 끝낸 묶음이 있나 */
const fullOn = (store: Store, date: string) =>
  allLogs(store).some((l) => l.done === date && Object.values(l.s ?? {}).filter((v) => v === "ok").length >= 5);
/** 5문제를 전부 「썼다」로 끝낸 날이 오늘(아직이면 어제)부터 며칠 이어졌나 */
function streakOf(store: Store, today: string): number {
  let d = fullOn(store, today) ? today : shift(today, -1);
  let n = 0;
  while (fullOn(store, d)) {
    n++;
    d = shift(d, -1);
  }
  return n;
}

/** 칸마다 지금 보이는 문제 — 바꿨으면 바꿔 풀 문제 */
function slotsOf(set: DailySet, swap: Record<string, number> | undefined) {
  return set.main.map((q, i) => {
    const k = swap?.[String(i)];
    const pool = set.spare.filter((s) => s.type === q.type);
    return { q: k != null && pool[k] ? pool[k] : q, swapped: k != null && !!pool[k] };
  });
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

/** 과목 줄 — 묶음 수를 받기 전에도 이름은 보인다 */
const CHIPS: { code: string; label: string }[] = [...DOMAINS.map((d) => ({ code: d.code as string, label: d.label })), { code: MIX, label: "섞어서" }];

export default function DailyClient() {
  const [today, setToday] = useState<string | null>(null);
  const [store, setStore] = useState<Store>({ sets: {} });
  const [dom, setDom] = useState<string | null>(null);
  const [view, setView] = useState(0);
  const [doms, setDoms] = useState<Record<string, DailyDomain>>({});
  const [set, setSet] = useState<DailySet | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    const t = ymd(new Date());
    const st = load();
    setToday(t);
    setStore(st);
    if (st.dom && CHIPS.some((c) => c.code === st.dom)) {
      setDom(st.dom);
      setView(curOf(st.sets[st.dom], t));
    }
    fetch("/api/daily")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: { domains: DailyDomain[] }) => setDoms(Object.fromEntries(j.domains.map((d) => [d.code, d]))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!dom) return;
    const key = `${dom}:${view}`;
    const hit = cache.get(key);
    if (hit) {
      setSet(hit);
      setErr(false);
      return;
    }
    let dead = false;
    setSet(null);
    setErr(false);
    fetch(`/api/daily?c=${dom}&i=${view}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: DailySet) => {
        if (dead) return;
        cache.set(key, j);
        setSet(j);
      })
      .catch(() => !dead && setErr(true));
    return () => {
      dead = true;
    };
  }, [dom, view]);

  const pick = (code: string) => {
    if (!today) return;
    setDom(code);
    setView(curOf(store.sets[code], today));
    setStore((prev) => {
      const next = { ...prev, dom: code };
      save(next);
      return next;
    });
  };

  const logs = dom ? store.sets[dom] : undefined;
  const log: SetLog | undefined = logs?.[String(view)];
  const ready = !!set && set.code === dom && set.i === view;

  /** 이 묶음 기록을 고친다 — 다섯 칸이 다 차면 끝낸 날을 적고, 비면 기록을 지운다 */
  const update = useCallback(
    (fn: (l: SetLog) => SetLog) => {
      if (!dom || !today || !set || set.code !== dom || set.i !== view) return;
      setStore((prev) => {
        const mine = { ...(prev.sets[dom] ?? {}) };
        const l = fn(mine[String(view)] ?? { d: today });
        const marked = slotsOf(set, l.swap).every((s) => l.s?.[s.q.id]);
        if (marked) l.done = l.done ?? today;
        else delete l.done;
        if (!Object.keys(l.s ?? {}).length && !Object.keys(l.swap ?? {}).length) delete mine[String(view)];
        else mine[String(view)] = l;
        const next = { ...prev, sets: { ...prev.sets, [dom]: mine } };
        save(next);
        return next;
      });
    },
    [dom, today, set, view],
  );

  const slots = useMemo(() => (ready && set ? slotsOf(set, log?.swap) : []), [ready, set, log?.swap]);
  const marks = log?.s ?? {};
  const wrote = slots.filter((s) => marks[s.q.id] === "ok").length;
  const gaveUp = slots.filter((s) => marks[s.q.id] === "no").length;
  const streak = today ? streakOf(store, today) : 0;

  const swap = (i: number) => {
    if (!set) return;
    const type = set.main[i].type;
    const pool = set.spare.filter((s) => s.type === type);
    const used = new Set(
      set.main.map((m, j) => (m.type === type ? log?.swap?.[String(j)] : undefined)).filter((v) => v != null),
    );
    const k = pool.findIndex((_, idx) => !used.has(idx));
    if (k < 0) return;
    update((d) => ({ ...d, swap: { ...(d.swap ?? {}), [String(i)]: k } }));
  };
  const canSwap = (i: number) => {
    if (!set || log?.swap?.[String(i)] != null) return false;
    const type = set.main[i].type;
    const pool = set.spare.filter((s) => s.type === type);
    const used = set.main.filter((m, j) => m.type === type && log?.swap?.[String(j)] != null).length;
    return used < pool.length;
  };
  const mark = (id: string, v: Mark | null) =>
    update((d) => {
      const s = { ...(d.s ?? {}) };
      if (v) s[id] = v;
      else delete s[id];
      return { ...d, s };
    });

  const cur = today ? curOf(logs, today) : 0;
  const last = lastOf(logs);
  const total = set?.sets ?? (dom ? doms[dom]?.sets : 0) ?? 0;
  const lap = total ? Math.floor(view / total) + 1 : 1;
  const week = today ? Array.from({ length: 7 }, (_, i) => shift(today, i - 6)) : [];
  const label = CHIPS.find((c) => c.code === dom)?.label ?? "";

  return (
    <div>
      <PageHeader
        title="🔥 매일 5문제"
        desc="과목을 고르면 그 과목만 1교시형 4문제 + 2교시형 1문제. 답안지에 직접 쓰고, 다 쓴 뒤에만 풀이를 본다."
        up={[
          { href: "/bank", label: "🏦 문제은행" },
          { href: "/exam", label: "📜 기출문제" },
        ]}
      />

      <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-2 text-xs font-semibold text-slate-500">
          과목 <span className="font-normal text-slate-400">· 숫자 = 끝낸 묶음 / 전체 묶음 · 과목마다 진도가 따로다</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CHIPS.map((c) => {
            const on = c.code === dom;
            const n = doms[c.code]?.sets ?? 0;
            const done = doneCount(store.sets[c.code]);
            const todayDone = today ? Object.values(store.sets[c.code] ?? {}).some((l) => l.done === today) : false;
            return (
              <button
                key={c.code}
                onClick={() => pick(c.code)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  on
                    ? "border-slate-900 bg-slate-900 text-amber-300"
                    : todayDone
                      ? "border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                } ${c.code === MIX ? "border-dashed" : ""}`}
              >
                {todayDone ? "🔥 " : ""}
                {c.label}
                {n > 0 && (
                  <span className="ml-1 font-normal opacity-70">
                    {n ? done % n : done}/{n}
                    {done >= n ? ` · ${Math.floor(done / n) + 1}바퀴` : ""}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {!dom && (
        <p className="rounded-2xl bg-slate-900 p-5 text-sm font-bold text-amber-200">
          과목부터 골라라. 고른 과목만 5문제씩 판다. 끝낸 묶음 다음 것이 내일 나온다.
        </p>
      )}

      {dom && (
        <section className="mb-5 rounded-2xl bg-slate-900 p-4 text-white shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setView((v) => Math.max(0, v - 1))}
                disabled={view <= 0}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-sm hover:bg-white/10 disabled:opacity-30"
                aria-label="앞 묶음"
              >
                ←
              </button>
              <div className="min-w-[10.5rem] text-center">
                <div className="text-lg font-black">
                  {label} <span className="text-amber-300">{view + 1}</span>번째 묶음
                </div>
                <div className="text-[11px] text-amber-300">
                  {view < cur ? "지난 묶음" : view > cur ? "한 묶음 더" : "오늘 몫"}
                  {total > 0 ? ` · 전체 ${total}묶음${lap > 1 ? ` · ${lap}바퀴째` : ""}` : ""}
                </div>
              </div>
              <button
                onClick={() => setView((v) => Math.min(last, v + 1))}
                disabled={view >= last}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-sm hover:bg-white/10 disabled:opacity-30"
                aria-label="다음 묶음"
              >
                →
              </button>
              {view !== cur && (
                <button onClick={() => setView(cur)} className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-slate-900">
                  오늘 몫으로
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
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-sm font-bold text-amber-200">
              {wrote >= 5
                ? "이 묶음 끝. 힘 남았으면 한 묶음 더 써라."
                : wrote + gaveUp >= 5
                  ? `못 쓴 ${gaveUp}문제는 풀이를 덮고 다시 써라. 본 것과 쓴 것은 다르다.`
                  : view < cur
                    ? "지난 묶음이다. 못 쓴 것부터 다시 써라."
                    : "풀이 먼저 열면 안 쓴 것이다. 종이 꺼내고 시간 재라."}
            </p>
            {log?.done && view < last && (
              <button
                onClick={() => setView(view + 1)}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-900 hover:bg-amber-300"
              >
                {label} 한 묶음 더 →
              </button>
            )}
          </div>
          {week.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-white/60">
              <span>최근 7일</span>
              {week.map((d) => {
                const n = setsOn(store, d);
                return (
                  <span
                    key={d}
                    className={`rounded-md px-1.5 py-0.5 font-bold ${
                      fullOn(store, d) ? "bg-amber-400 text-slate-900" : n > 0 ? "bg-white/20 text-white" : "bg-white/5 text-white/50"
                    }`}
                    title={`${d} — 끝낸 묶음 ${n}개`}
                  >
                    {Number(d.slice(8))}일 {n > 0 ? `${n}묶음` : "–"}
                  </span>
                );
              })}
            </div>
          )}
        </section>
      )}

      {dom && err && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          문제를 받지 못했어요. 통신 상태를 보고 다시 열어 주세요.
        </p>
      )}
      {dom && !ready && !err && <p className="p-6 text-center text-sm text-slate-400">문제를 가져오는 중…</p>}

      {slots.map((s, i) => (
        <QuestionCard
          key={`${dom}-${view}-${s.q.id}`}
          no={i}
          q={s.q}
          swapped={s.swapped}
          mark={marks[s.q.id]}
          onMark={(v) => mark(s.q.id, v)}
          onSwap={canSwap(i) ? () => swap(i) : undefined}
        />
      ))}

      {ready && set && (
        <p className="mt-6 text-xs leading-relaxed text-slate-400">
          {set.label} 문제는 1교시형 {set.pool.one}문제 · 2교시형 {set.pool.two}문제가 차례대로 돈다. 그중 「다음 본시험 출제 가능성이 높은 토픽(위 200개) +
          해설집·모범답안이 직접 걸린 문항」은 1교시형 {set.pool.strict.one} · 2교시형 {set.pool.strict.two}문제다
          {set.pool.strict.one < set.pool.one || set.pool.strict.two < set.pool.two
            ? " — 모자라는 만큼은 풀이가 있는 문항, 중요도·빈출 상·중 문항 차례로 채웠다(풀이가 직접 안 걸린 문제도 섞일 수 있다)"
            : ""}
          . 과목과 묶음 번호가 같으면 어느 기기에서 열어도 같은 문제지만, 진도 기록은 이 브라우저에만 남는다.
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
