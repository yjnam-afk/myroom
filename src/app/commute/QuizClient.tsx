"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { QuizTopic } from "@/lib/quizData";
import { explainHref } from "@/lib/links";
import { GAP, MAX_LV, fail, learned, loadStore, pass, saveStore, tally, today, type Rec, type Store } from "./quizStore";

/**
 * 지하철 퀴즈 — 아무것도 모른다고 치고 시작한다.
 * 2026-11-29 "지하철은 퀴즈형태로 점진적 암기를 하고싶어" · "기초가 없다 생각하고 시작 — 매번 문제가 기초가 없는데 많은걸 요구한다는 점, 지루하다는 점".
 *
 * 새 토픽 = 「배우기」 네 걸음. 걸음마다 **짧게 읽고 → 방금 읽은 것만 한 문제**:
 *   ① 왜 있나 · 먼저 알아둘 말 → 뜻을 보고 말 고르기      ② 어떻게 돌아가나 → 둘 중 먼저 일어나는 일
 *   ③ 교재 정의 · 특징 → 둘 중 맞는 정의                  ④ 표 한 장 → 설명을 보고 항목 고르기
 * 틀려도 깎이지 않는다 — 카드를 다시 보여 주고 다시 풀게 한다.
 * 배운 토픽은 날을 띄워 한 문제씩 다시 묻는다(내일 정의 → 이틀 뒤 표·특징 → 나흘 뒤 정의 보고 토픽 → 이레 뒤 백지로 떠올리기).
 * 한 묶음은 복습 몇 개 + 새 토픽 한두 개로 짧게 끝난다. 글자는 지어내지 않는다(quizData.ts 머리말).
 */
type LearnKind = "term" | "order" | "def" | "item";
const LEARN_LABEL: Record<LearnKind, string> = { term: "왜 있나", order: "어떻게 돌아가나", def: "교재 정의", item: "구성" };
type Item = { id: string; mode: "learn"; step: LearnKind } | { id: string; mode: "review" };
type Question = {
  form: "choice" | "recall";
  prompt: string;
  /** 문제 본문(정의·설명) — **굵게** 가능 */
  body?: string;
  options: string[];
  answer: number;
  /** 답을 고른 뒤 보여 줄 한 줄 */
  note?: string;
  label: string;
};

const PRI_KEY = "commute-quiz-pri";
type Pri = "all" | "mid" | "top";
const PRI_LABEL: Record<Pri, string> = { all: "전체", mid: "상·중", top: "상만" };
const priOk = (t: QuizTopic, p: Pri) => p === "all" || t.priority === "상" || (p === "mid" && t.priority === "중");

const shuffle = <T,>(a: T[]): T[] => {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (s: string) => s.replace(/\s*[(（].*$/, "").trim();

/** 정의·설명 속 토픽 이름을 가린다 — 이름이 그대로 적혀 있으면 문제가 안 된다 */
function mask(text: string, t: QuizTopic): string {
  const names = [t.name, ...(t.title.match(/[(（]([^)）]+)[)）]/)?.[1].split(/[,，]/) ?? []), ...t.concepts.map((c) => bare(c.name))]
    .map((x) => x.trim())
    .filter((x) => x.length >= 2)
    .sort((a, b) => b.length - a.length);
  let out = text;
  for (const n of names) out = out.replace(new RegExp(esc(n), "gi"), "○○");
  return out;
}
const hide = (text: string, word: string) => (bare(word).length >= 2 ? text.replace(new RegExp(esc(bare(word)), "g"), "○○") : text);

/** 가까운 토픽부터 — 같은 분류, 같은 영역, 그다음 차례가 가까운 순 */
function neighbors(t: QuizTopic, all: QuizTopic[]): QuizTopic[] {
  const i = all.indexOf(t);
  return all
    .filter((x) => x !== t && x.name !== t.name)
    .map((x) => ({ x, d: (x.group === t.group && x.area === t.area ? 0 : x.area === t.area ? 1000 : 2000) + Math.abs(all.indexOf(x) - i) }))
    .sort((a, b) => a.d - b.d)
    .map((o) => o.x);
}

/** 이 토픽의 배우기 걸음 — 재료가 없는 걸음은 뺀다 */
function learnSteps(t: QuizTopic): LearnKind[] {
  const s: LearnKind[] = [];
  if (t.why || t.terms.length) s.push("term");
  if (t.how.length) s.push("order");
  s.push("def");
  if (t.tables.length) s.push("item");
  return s;
}

function defChoice(t: QuizTopic, all: QuizTopic[], n: number, label: string): Question | null {
  const others = Array.from(new Set(neighbors(t, all).map((x) => mask(x.short, x)).filter((s) => s !== t.short))).slice(0, n - 1);
  if (!others.length) return null;
  const opts = shuffle([t.short, ...others]);
  return { form: "choice", label, prompt: `「${t.name}」의 정의는?`, options: opts.map((o) => (o === t.short ? mask(o, t) : o)), answer: opts.indexOf(t.short) };
}
function itemChoice(t: QuizTopic, tb: QuizTopic["tables"][number], label: string): Question {
  const row = pick(tb.items);
  const opts = shuffle([row.name, ...shuffle(tb.items.filter((x) => x.name !== row.name).map((x) => x.name)).slice(0, 3)]);
  return {
    form: "choice",
    label,
    prompt: `${tb.caption} — 이 설명에 맞는 것은?`,
    body: hide(row.desc, row.name),
    options: opts,
    answer: opts.indexOf(row.name),
    note: `${row.name} — ${row.desc}`,
  };
}

/** 배우기 걸음의 문제 — 방금 본 카드 안에서만 낸다. 낼 것이 없으면 null(읽기만 하고 넘어간다) */
function learnQuestion(t: QuizTopic, step: LearnKind, all: QuizTopic[]): Question | null {
  if (step === "term") {
    if (t.terms.length < 2) return null;
    const [w, m] = pick(t.terms);
    const opts = shuffle(t.terms.map((x) => x[0]));
    return { form: "choice", label: "말 고르기", prompt: "방금 읽은 말 가운데, 이 뜻에 맞는 것은?", body: hide(m, w), options: opts, answer: opts.indexOf(w), note: `${w} · ${m}` };
  }
  if (step === "order") {
    if (t.how.length < 2) return null;
    const i = Math.floor(Math.random() * (t.how.length - 1));
    const opts = shuffle([t.how[i], t.how[i + 1]]);
    return { form: "choice", label: "차례", prompt: "둘 중 먼저 일어나는 일은?", options: opts, answer: opts.indexOf(t.how[i]) };
  }
  if (step === "def") return defChoice(t, all, 2, "정의 고르기");
  return itemChoice(t, t.tables[0], "항목 고르기");
}

/** 다시 물을 때의 문제 — 단계가 오를수록 보기가 늘고, 마지막은 보기 없이 떠올린다 */
function reviewQuestion(t: QuizTopic, lv: number, all: QuizTopic[]): Question {
  const stage = lv >= MAX_LV ? pick([2, 3, 4, 4]) : Math.max(1, lv);
  if (stage === 1) {
    const q = defChoice(t, all, 3, "정의 고르기");
    if (q) return q;
  }
  if (stage === 2) {
    const mine = new Set(t.features);
    const other = neighbors(t, all).find((x) => x.features.some((f) => !mine.has(f)));
    if (t.features.length >= 3 && other && (!t.tables.length || Math.random() < 0.4)) {
      const odd = pick(other.features.filter((f) => !mine.has(f)));
      const opts = shuffle([...t.features, odd]);
      return { form: "choice", label: "특징 가려내기", prompt: `「${t.name}」의 특징이 아닌 것은?`, options: opts, answer: opts.indexOf(odd), note: `「${odd}」는 ${other.name}의 특징입니다.` };
    }
    if (t.tables.length) {
      const q = itemChoice(t, pick(t.tables), "항목 고르기");
      return { ...q, prompt: `「${t.name}」 · ${q.prompt}` };
    }
  }
  if (stage <= 3) {
    const others = Array.from(new Set(neighbors(t, all).map((x) => x.name))).slice(0, 3);
    if (others.length) {
      const opts = shuffle([t.name, ...others]);
      return { form: "choice", label: "토픽 고르기", prompt: "이 정의는 어떤 토픽일까요?", body: mask(t.def, t), options: opts, answer: opts.indexOf(t.name) };
    }
  }
  return { form: "recall", label: "백지로 떠올리기", prompt: `「${t.name}」 — 백지에 쓴다고 생각하고 속으로 말해 보세요.`, options: [], answer: 0 };
}

/** 이번 묶음 — 다시 물을 날이 된 토픽 몇 개(몸풀기) + 새 토픽 한두 개의 배우기 걸음 */
function buildBatch(topics: QuizTopic[], recs: Record<string, Rec>, pri: Pri, day: number, ahead = false): Item[] {
  const due = topics
    .filter((t) => recs[t.id] && recs[t.id].lv >= 1 && recs[t.id].due <= day)
    .sort((a, b) => recs[a.id].due - recs[b.id].due || recs[a.id].lv - recs[b.id].lv)
    .slice(0, 5);
  const half = topics.filter((t) => recs[t.id] && recs[t.id].lv === 0);
  const fresh = topics.filter((t) => !recs[t.id] && priOk(t, pri));
  const learn = [...half, ...fresh].slice(0, due.length >= 3 ? 1 : 2);
  const out: Item[] = [
    ...due.map((t) => ({ id: t.id, mode: "review" as const })),
    ...learn.flatMap((t) => learnSteps(t).slice(recs[t.id]?.st ?? 0).map((step) => ({ id: t.id, mode: "learn" as const, step }))),
  ];
  if (!out.length && ahead) {
    return topics
      .filter((t) => recs[t.id] && recs[t.id].lv >= 1)
      .sort((a, b) => recs[a.id].due - recs[b.id].due)
      .slice(0, 6)
      .map((t) => ({ id: t.id, mode: "review" as const }));
  }
  return out;
}

function Bold({ text }: { text: string }) {
  const parts = text.split("**");
  return <>{parts.map((p, i) => (i % 2 ? <strong key={i} className="text-slate-900">{p}</strong> : <span key={i}>{p}</span>))}</>;
}

/** 배우기 카드 — 한 걸음에 한 장. 앞의 두 장은 처음 보는 사람용 풀이, 뒤의 두 장은 교재 그대로 */
function Study({ t, step }: { t: QuizTopic; step: LearnKind }) {
  if (step === "term")
    return (
      <div className="space-y-3">
        {t.why && (
          <div className="border-l-4 border-amber-300 pl-3">
            <p className="text-xs font-bold text-amber-700">왜 있나</p>
            <p className="text-[16px] leading-8 text-slate-800">{t.why}</p>
          </div>
        )}
        {t.terms.length > 0 && (
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <p className="text-xs font-bold text-slate-500">먼저 알아둘 말</p>
            <ul className="mt-1 space-y-1.5">
              {t.terms.map(([w, m]) => (
                <li key={w} className="text-[15px] leading-7 text-slate-700">
                  <span className="font-semibold text-slate-900">{w}</span> <span className="text-slate-400">·</span> {m}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  if (step === "order")
    return (
      <div className="border-l-4 border-sky-300 pl-3">
        <p className="text-xs font-bold text-sky-700">어떻게 돌아가나</p>
        <ol className="mt-0.5 space-y-2">
          {t.how.map((h, i) => (
            <li key={i} className="flex gap-2 text-[16px] leading-8 text-slate-800">
              <span className="mt-[7px] h-[18px] w-[18px] shrink-0 rounded-full bg-sky-100 text-center text-[11px] font-bold leading-[18px] text-sky-700">{i + 1}</span>
              <span>{h}</span>
            </li>
          ))}
        </ol>
        {t.ex && (
          <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-[15px] leading-7 text-slate-700">
            <span className="mr-1.5 text-xs font-bold text-sky-700">예</span>
            {t.ex}
          </p>
        )}
      </div>
    );
  if (step === "def")
    return (
      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-500">교재 정의 — 시험지에 쓰는 문장</p>
        <p className="text-[17px] leading-8 text-slate-800">
          <Bold text={t.def} />
        </p>
        {t.concepts.map((c) => (
          <p key={c.name} className="text-[15px] leading-7 text-slate-700">
            <span className="font-semibold text-slate-900">{c.name}</span> — {c.def}
          </p>
        ))}
        {t.features.length > 0 && (
          <p className="flex flex-wrap items-center gap-1.5 text-[15px] text-slate-700">
            <span className="text-xs font-bold text-slate-500">특징</span>
            {t.features.map((f) => (
              <span key={f} className="rounded-full bg-slate-100 px-2.5 py-0.5">{f}</span>
            ))}
          </p>
        )}
      </div>
    );
  const tb = t.tables[0];
  return (
    <div>
      <p className="text-[15px] font-bold text-brand-800">{tb.caption}</p>
      {tb.gloss && <p className="mt-0.5 text-[14px] leading-6 text-slate-500">{tb.gloss}</p>}
      <ul className="mt-2 space-y-1.5">
        {tb.items.map((it) => (
          <li key={it.name} className="text-[16px] leading-7 text-slate-800">
            <span className="font-semibold text-slate-900">{it.name}</span>
            <span className="text-slate-400"> — </span>
            {it.desc}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 백지 떠올리기의 답 — 정의·특징·표 항목(교재 그대로) */
function Answer({ t }: { t: QuizTopic }) {
  return (
    <div className="mt-4 space-y-3 rounded-xl bg-slate-50 px-3 py-3 text-[15px] leading-7 text-slate-800">
      <p>
        <span className="mr-1 text-xs font-bold text-slate-500">① 정의</span>
        <Bold text={t.def} />
      </p>
      {t.features.length > 0 && (
        <p>
          <span className="mr-1 text-xs font-bold text-slate-500">② 특징</span>
          {t.features.join(" · ")}
        </p>
      )}
      {t.tables.slice(0, 2).map((tb, i) => (
        <div key={i}>
          <p className="text-xs font-bold text-slate-500">
            {"③④"[i]} {tb.caption}
          </p>
          <ul className="mt-0.5 space-y-0.5">
            {tb.items.map((it) => (
              <li key={it.name}>
                <span className="font-semibold text-slate-900">{it.name}</span>
                <span className="text-slate-400"> — </span>
                <span className="text-slate-600">{it.desc}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Controls({ pri, onPri, onReset }: { pri: Pri; onPri: (p: Pri) => void; onReset: () => void }) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <span>새 토픽 범위</span>
      {(Object.keys(PRI_LABEL) as Pri[]).map((p) => (
        <button key={p} type="button" onClick={() => onPri(p)} className={`rounded-full border px-3 py-1 ${p === pri ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600"}`}>
          {PRI_LABEL[p]}
        </button>
      ))}
      <button type="button" onClick={onReset} className="ml-auto text-slate-400 underline decoration-slate-200 underline-offset-2">
        처음부터 다시
      </button>
    </div>
  );
}

type Phase = "card" | "q" | "right" | "wrong";

export default function QuizClient({ d, label, topics }: { d: string; label: string; topics: QuizTopic[] }) {
  const byId = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);
  const ids = useMemo(() => topics.map((t) => t.id), [topics]);
  const [store, setStore] = useState<Store | null>(null);
  const [pri, setPri] = useState<Pri>("all");
  const [queue, setQueue] = useState<Item[]>([]);
  const [pos, setPos] = useState(0);
  const [phase, setPhase] = useState<Phase>("card");
  const [q, setQ] = useState<Question | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  /** 배우기에서 같은 걸음을 틀린 횟수 — 두 번 틀리면 그냥 넘어갈 수 있다 */
  const [tries, setTries] = useState(0);
  const [peek, setPeek] = useState(false);
  const [shown, setShown] = useState(false);
  const [combo, setCombo] = useState(0);
  const [result, setResult] = useState<{ learned: string[]; ok: number; no: string[] }>({ learned: [], ok: 0, no: [] });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recs = useMemo(() => store?.[d] ?? {}, [store, d]);
  const item = queue[pos];
  const t = item ? byId.get(item.id) : undefined;

  /** 그 자리의 문제를 연다 */
  const open = useCallback(
    (it: Item | undefined, s: Store) => {
      setChosen(null);
      setTries(0);
      setPeek(false);
      setShown(false);
      const tp = it ? byId.get(it.id) : undefined;
      if (!it || !tp) {
        setQ(null);
        return;
      }
      if (it.mode === "learn") {
        setQ(learnQuestion(tp, it.step, topics));
        setPhase("card");
      } else {
        setQ(reviewQuestion(tp, s[d]?.[tp.id]?.lv ?? 1, topics));
        setPhase("q");
      }
    },
    [byId, topics, d],
  );

  const start = useCallback(
    (s: Store, p: Pri, ahead = false) => {
      const batch = buildBatch(topics, s[d] ?? {}, p, today(), ahead);
      setQueue(batch);
      setPos(0);
      setResult({ learned: [], ok: 0, no: [] });
      open(batch[0], s);
    },
    [topics, d, open],
  );

  useEffect(() => {
    const s = loadStore();
    let p: Pri = "all";
    try {
      const saved = window.localStorage.getItem(PRI_KEY);
      if (saved === "mid" || saved === "top") p = saved;
    } catch {
      /* 그대로 전체 */
    }
    setStore(s);
    setPri(p);
    start(s, p);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [start]);

  const commit = (id: string, rec: Rec): Store => {
    const next: Store = { ...(store ?? {}), [d]: { ...(store?.[d] ?? {}), [id]: rec } };
    setStore(next);
    saveStore(next);
    return next;
  };

  /** 다음 문제로 — 늦게 불리는 타이머가 옛 값을 보지 않게 그때그때의 값을 받는다 */
  const goNext = (qu: Item[] = queue, s: Store | null = store) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!s) return;
    const np = pos + 1;
    setPos(np);
    open(qu[np], s);
    window.scrollTo({ top: 0 });
  };
  const later = (qu: Item[], s: Store) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => goNext(qu, s), 1100);
  };

  /** 배우기 한 걸음을 끝냈다 */
  const stepDone = (auto: boolean) => {
    if (!t || !item || item.mode !== "learn") return;
    const steps = learnSteps(t).length;
    const rec = learned(recs[t.id], steps, today());
    const s = commit(t.id, rec);
    if (rec.lv >= 1) setResult((r) => ({ ...r, learned: [...r.learned, t.id] }));
    if (auto) later(queue, s);
    else goNext(queue, s);
  };

  const answer = (i: number) => {
    if (!q || !t || !item || !store || phase !== "q") return;
    setChosen(i);
    const ok = q.form === "recall" ? i === 0 : i === q.answer;
    setCombo((c) => (ok ? c + 1 : 0));
    if (item.mode === "learn") {
      if (ok) {
        setPhase("right");
        stepDone(true);
      } else {
        setPhase("wrong");
        setTries((n) => n + 1);
      }
      return;
    }
    const day = today();
    if (ok) {
      const s = commit(t.id, pass(recs[t.id], day));
      setResult((r) => ({ ...r, ok: r.ok + 1 }));
      setPhase("right");
      if (q.form === "choice") later(queue, s);
    } else {
      commit(t.id, fail(recs[t.id], day));
      setResult((r) => ({ ...r, no: r.no.includes(t.id) ? r.no : [...r.no, t.id] }));
      // 틀린 토픽은 이번 묶음 끝에 한 번 더
      if (queue.filter((x) => x.id === t.id && x.mode === "review").length < 2) setQueue((qu) => [...qu, { id: t.id, mode: "review" }]);
      setPhase("wrong");
    }
  };

  /** 배우기에서 틀린 뒤 — 같은 걸음을 새 문제로 */
  const retry = () => {
    if (!t || !item || item.mode !== "learn") return;
    setQ(learnQuestion(t, item.step, topics));
    setChosen(null);
    setPeek(false);
    setPhase("q");
  };

  /** 이미 아는 토픽 — 배우기를 건너뛰고 「백지로 떠올리기」만 남긴다 */
  const skip = () => {
    if (!t || !store) return;
    const s = commit(t.id, { lv: 4, due: today(), gap: 0, ok: recs[t.id]?.ok ?? 0, no: recs[t.id]?.no ?? 0 });
    const rest = queue.filter((x, k) => k <= pos || x.id !== t.id);
    const qu: Item[] = [...rest.slice(0, pos + 1), { id: t.id, mode: "review" }, ...rest.slice(pos + 1)];
    setQueue(qu);
    goNext(qu, s);
  };

  const changePri = (p: Pri) => {
    setPri(p);
    try {
      window.localStorage.setItem(PRI_KEY, p);
    } catch {
      /* 저장 못 해도 이번에는 적용된다 */
    }
    if (store) start(store, p);
  };
  const reset = () => {
    if (!store || !window.confirm(`${label} 퀴즈 기록을 지우고 처음부터 다시 할까요?`)) return;
    const next = { ...store };
    delete next[d];
    setStore(next);
    saveStore(next);
    start(next, pri);
  };

  const sum = tally(recs, ids, today());
  const head = (
    <div className="mb-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <Link href="/commute" className="text-brand-600 hover:underline">← 과목</Link>
        <h1 className="text-lg font-bold text-slate-900">🚇 {label}</h1>
        {combo >= 3 && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-700">🔥 {combo}연속</span>}
        <Link href={`/commute/${d}`} className="ml-auto text-xs text-slate-500 hover:underline">📖 읽기</Link>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        외움 <b className="text-emerald-600">{sum.done}</b> · 익히는 중 <b className="text-brand-700">{sum.learning}</b> · 새 토픽 {sum.fresh}
        <span className="text-slate-300"> / </span>
        {topics.length}
      </p>
    </div>
  );

  if (!store) return <div className="mx-auto max-w-xl">{head}<p className="py-10 text-center text-sm text-slate-400">불러오는 중…</p></div>;

  // ── 묶음을 다 풀었거나 오늘 낼 것이 없다 ──
  if (!item || !t) {
    const solved = result.learned.length + result.ok + result.no.length > 0;
    const more = buildBatch(topics, recs, pri, today()).length > 0;
    const tomorrow = topics.filter((x) => recs[x.id] && recs[x.id].lv >= 1 && recs[x.id].due === today() + 1).length;
    return (
      <div className="mx-auto max-w-xl break-keep pb-10">
        {head}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
          {solved ? (
            <>
              <p className="text-2xl">👏</p>
              <p className="mt-1 text-lg font-bold text-slate-900">이번 묶음 끝</p>
              <p className="mt-1 text-sm text-slate-600">
                {result.learned.length > 0 && (
                  <>
                    새로 배운 토픽 <b className="text-brand-700">{result.learned.length}</b>
                    {" · "}
                  </>
                )}
                복습 맞힘 <b className="text-emerald-600">{result.ok}</b> · 틀림 <b className="text-rose-600">{result.no.length}</b>
              </p>
              {result.learned.length > 0 && (
                <p className="mt-2 text-sm text-slate-700">
                  {result.learned.map((id) => byId.get(id)?.name).join(" · ")}
                  <span className="block text-xs text-slate-400">내일 한 문제씩 다시 물어볼게요.</span>
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-2xl">✅</p>
              <p className="mt-1 text-lg font-bold text-slate-900">오늘 볼 것은 다 봤어요</p>
              <p className="mt-1 text-sm text-slate-600">
                {tomorrow > 0 ? `내일 다시 물을 토픽 ${tomorrow}개가 기다립니다.` : "다시 물을 날이 된 토픽이 없습니다."}
                {sum.fresh > 0 && pri !== "all" ? " 새 토픽 범위를 넓히면 더 배울 것이 있습니다." : ""}
              </p>
            </>
          )}
          {result.no.length > 0 && (
            <ul className="mt-3 space-y-1 text-left text-sm">
              {result.no.map((id) => (
                <li key={id} className="flex items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-1.5">
                  <span className="min-w-0 truncate text-slate-800">{byId.get(id)?.name}</span>
                  <Link href={`/commute/${d}#${id}`} className="shrink-0 text-xs text-brand-700 hover:underline">📖 읽기</Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 space-y-2">
            {more ? (
              <button type="button" onClick={() => start(store, pri)} className="block w-full rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
                계속 →
              </button>
            ) : (
              sum.done + sum.learning > 0 && (
                <button type="button" onClick={() => start(store, pri, true)} className="block w-full rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
                  미리 복습하기
                </button>
              )
            )}
            <Link href="/commute" className="block rounded-2xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700">다른 과목</Link>
          </div>
        </div>
        <Controls pri={pri} onPri={changePri} onReset={reset} />
      </div>
    );
  }

  const learn = item.mode === "learn";
  const steps = learnSteps(t);
  const stepNo = learn ? steps.indexOf(item.step) + 1 : 0;
  const lv = recs[t.id]?.lv ?? 0;
  const done = phase === "right" || phase === "wrong";
  const showCard = learn && (phase === "card" || phase === "wrong" || peek);
  const showQ = !!q && phase !== "card";

  return (
    <div className="mx-auto max-w-xl break-keep pb-28">
      {head}
      <div className="h-1 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full bg-brand-500 transition-all" style={{ width: `${(pos / Math.max(queue.length, 1)) * 100}%` }} />
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
          {learn ? (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-700">새 토픽 · {stepNo}/{steps.length} {LEARN_LABEL[item.step]}</span>
          ) : (
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-700">다시 묻기 · {q?.label}</span>
          )}
          <span className="min-w-0 truncate">
            {t.area} › {t.group}
          </span>
        </div>
        {(learn || done) && <h2 className="mt-2 text-xl font-bold leading-snug text-slate-900">{t.title}</h2>}

        {showCard && (
          <div className="mt-3">
            <Study t={t} step={item.step} />
          </div>
        )}
        {learn && phase === "card" && (
          <button type="button" onClick={() => (q ? setPhase("q") : stepDone(false))} className="mt-5 block w-full rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
            {q ? "읽었어요 — 한 문제 풀기" : "읽었어요 →"}
          </button>
        )}

        {showQ && q && (
          <div className={showCard ? "mt-5 border-t border-dashed border-slate-200 pt-4" : "mt-3"}>
            <p className="text-[17px] font-bold leading-7 text-slate-900">{q.prompt}</p>
            {q.body && (
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-3 text-[16px] leading-8 text-slate-800">
                <Bold text={q.body} />
              </p>
            )}
            {q.form === "choice" ? (
              <div className="mt-4 space-y-2">
                {q.options.map((o, i) => {
                  const isAns = i === q.answer;
                  const cls = !done
                    ? "border-slate-200 bg-white text-slate-800 active:bg-slate-100"
                    : isAns
                      ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                      : i === chosen
                        ? "border-rose-400 bg-rose-50 text-rose-900"
                        : "border-slate-100 bg-white text-slate-400";
                  return (
                    <button key={i} type="button" disabled={done} onClick={() => answer(i)} className={`block min-h-[52px] w-full rounded-xl border-2 px-4 py-3 text-left text-[16px] leading-7 transition ${cls}`}>
                      {done && isAns && "✓ "}
                      {done && !isAns && i === chosen && "✗ "}
                      {o}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-3">
                <ol className="space-y-1 text-[15px] leading-7 text-slate-700">
                  <li>① 정의 한 문장</li>
                  <li>② 특징 3개</li>
                  {t.tables.slice(0, 2).map((tb, i) => (
                    <li key={i}>
                      {"③④"[i]} {tb.caption} — 항목 {tb.items.length}개
                    </li>
                  ))}
                </ol>
                {!shown ? (
                  <button type="button" onClick={() => setShown(true)} className="mt-4 block w-full rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
                    답 보기
                  </button>
                ) : (
                  <Answer t={t} />
                )}
                {shown && !done && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => answer(1)} className="min-h-[52px] rounded-xl border-2 border-rose-300 bg-rose-50 px-3 py-3 text-base font-bold text-rose-700">
                      😵 막혔다
                    </button>
                    <button type="button" onClick={() => answer(0)} className="min-h-[52px] rounded-xl border-2 border-emerald-400 bg-emerald-50 px-3 py-3 text-base font-bold text-emerald-700">
                      ✅ 떠올랐다
                    </button>
                  </div>
                )}
              </div>
            )}
            {phase === "q" && learn && !peek && (
              <button type="button" onClick={() => setPeek(true)} className="mt-3 block w-full text-center text-sm text-brand-700 underline decoration-brand-200 underline-offset-2">
                🔎 카드 다시 보기
              </button>
            )}
            {phase === "q" && !learn && q.form === "choice" && (
              <button type="button" onClick={() => answer(-1)} className="mt-3 block w-full text-center text-sm text-slate-500 underline decoration-slate-200 underline-offset-2">
                잘 모르겠어요 — 답 보기
              </button>
            )}
          </div>
        )}

        {done && (
          <div className={`mt-4 rounded-xl px-3 py-3 text-[15px] leading-7 ${phase === "right" ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"}`}>
            <p className="font-bold">{phase === "right" ? (learn && stepNo === steps.length ? `🎉 「${t.name}」 배우기 끝` : "맞았어요") : learn ? "괜찮아요 — 위 카드를 다시 보고 한 번 더" : "틀렸어요 — 이번 묶음 끝에 한 번 더 나옵니다"}</p>
            {q?.note && <p className="mt-1">{q.note}</p>}
            {!learn && (
              <p className="mt-1 text-slate-800">
                <span className="mr-1 text-xs font-bold text-slate-500">정의</span>
                <Bold text={t.def} />
              </p>
            )}
            {phase === "right" && (
              <p className="mt-1 text-xs text-slate-600">
                {learn
                  ? stepNo === steps.length
                    ? "내일 한 문제로 다시 물어볼게요."
                    : `다음은 ${LEARN_LABEL[steps[stepNo]]}.`
                  : lv >= MAX_LV
                    ? `외운 토픽 — ${recs[t.id]?.gap ?? GAP[MAX_LV]}일 뒤에 다시 확인합니다.`
                    : `${GAP[lv]}일 뒤에 조금 더 어렵게 다시 묻습니다.`}
              </p>
            )}
            {!learn && (
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <Link href={`/commute/${d}#${t.id}`} className="text-brand-700 hover:underline">📖 이 토픽 읽기</Link>
                <Link href={explainHref(t.title)} className="text-brand-700 hover:underline">💡 토픽 설명·답안지</Link>
              </p>
            )}
          </div>
        )}
      </div>

      {learn && phase === "card" && stepNo === 1 && (
        <button type="button" onClick={skip} className="mt-3 block w-full text-center text-xs text-slate-400 underline decoration-slate-200 underline-offset-2">
          이미 아는 토픽이에요 — 배우기 건너뛰기
        </button>
      )}
      <Controls pri={pri} onPri={changePri} onReset={reset} />

      {done && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="mx-auto flex max-w-xl gap-2">
            {learn && phase === "wrong" ? (
              <>
                {tries >= 2 && (
                  <button type="button" onClick={() => stepDone(false)} className="rounded-2xl border border-slate-300 px-4 py-3.5 text-sm font-semibold text-slate-600">
                    넘어가기
                  </button>
                )}
                <button type="button" onClick={retry} className="flex-1 rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
                  다시 풀기
                </button>
              </>
            ) : (
              <button type="button" onClick={() => goNext()} className="flex-1 rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
                {pos + 1 >= queue.length ? "결과 보기" : "다음 →"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
