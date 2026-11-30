"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { QuizTopic } from "@/lib/quizData";
import { explainHref } from "@/lib/links";
import { GAP, MAX_LV, fail, learned, loadStore, pass, saveStore, tally, today, type Rec, type Store } from "./quizStore";
import { CIRC, LEARN_LABEL, PASS, PRI_KEY, buildBatch, grade, learnQuestion, learnSteps, reviewQuestion, type Item, type Pri, type Question } from "./quizLogic";
import { Bold, Controls, Study } from "./QuizStudy";

/**
 * 지하철 퀴즈 — 아무것도 모른다고 치고 시작하고, **답안지에 쓸 키워드를 하나하나 직접 떠올려 적는다.**
 * 2026-11-29 "지하철은 퀴즈형태로 점진적 암기를 하고싶어" · "기초가 없다 생각하고 시작 — 매번 문제가 기초가 없는데 많은걸 요구한다는 점, 지루하다는 점"
 * · 같은 날 "기술사는 객관식이 아니라 답안지에 적어야할 키워드 하나하나가 중요하니까 퀴즈도 그렇게 내야해".
 *
 * 새 토픽 = 「배우기」 네 걸음. 걸음마다 **짧게 읽고 → 방금 읽은 것만 묻는다**:
 *   ① 왜 있나 · 먼저 알아둘 말 → 뜻을 보고 말 고르기      ② 어떻게 돌아가나 → 읽은 문장의 빈칸에 들어갈 이름 고르기
 *   (①②는 처음 보는 사람용 풀이라 고르기로 가볍게 묻는다 — 답안지에 쓰는 글이 아니다)
 *   ③ 교재 정의 · 특징 → 정의의 핵심어 빈칸 + 특징 3개 적기   ④ 표 한 장 → 설명을 보고 항목 이름 적기
 * 배운 토픽은 날을 띄워 다시 묻는다 — **전부 적기 문제**이고 단계가 오를수록 도움말이 줄어든다:
 *   내일 정의 핵심어·특징 → 이틀 뒤 표 항목(설명 보고) → 나흘 뒤 교재 키워드·표 항목(표 이름만 보고) → 이레 뒤 백지(정의 문장·특징·키워드·표 전부).
 * 적은 것은 답과 견줘 키워드마다 ○/✗ 로 보인다. 적지 않고 속으로 떠올렸으면 답을 본 뒤 맞힌 것을 눌러 ○ 로 바꾼다.
 * 키워드의 80% 이상을 맞혀야 다음 단계로 간다. 글자는 지어내지 않는다(quizData.ts 머리말).
 */

/** card 배우기 카드 읽기 · q 문제 · right/wrong 고르기 문제의 결과 · mark 적기 문제의 답 맞추기 */
type Phase = "card" | "q" | "right" | "wrong" | "mark";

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
  /** 적기 문제 — 칸마다 적은 말, 답을 맞춰 본 뒤의 ○/✗ */
  const [typed, setTyped] = useState<string[]>([]);
  const [marks, setMarks] = useState<boolean[]>([]);
  /** 배우기에서 같은 걸음을 틀린 횟수 — 두 번 틀리면 그냥 넘어갈 수 있다 */
  const [tries, setTries] = useState(0);
  const [peek, setPeek] = useState(false);
  const [combo, setCombo] = useState(0);
  const [result, setResult] = useState<{ learned: string[]; ok: number; no: string[]; miss: Record<string, string[]> }>({ learned: [], ok: 0, no: [], miss: {} });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recs = useMemo(() => store?.[d] ?? {}, [store, d]);
  const item = queue[pos];
  const t = item ? byId.get(item.id) : undefined;

  /** 그 자리의 문제를 연다 */
  const open = useCallback(
    (it: Item | undefined, s: Store) => {
      setChosen(null);
      setTyped([]);
      setMarks([]);
      setTries(0);
      setPeek(false);
      const tp = it ? byId.get(it.id) : undefined;
      if (!it || !tp) {
        setQ(null);
        return;
      }
      if (it.mode === "learn") {
        setQ(learnQuestion(tp, it.step));
        setPhase("card");
      } else {
        setQ(reviewQuestion(tp, s[d]?.[tp.id]?.lv ?? 1));
        setPhase("q");
      }
    },
    [byId, d],
  );

  const start = useCallback(
    (s: Store, p: Pri, ahead = false) => {
      const batch = buildBatch(topics, s[d] ?? {}, p, today(), ahead);
      setQueue(batch);
      setPos(0);
      setResult({ learned: [], ok: 0, no: [], miss: {} });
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

  /** 고르기 문제(배우기 ①②)에 답했다 */
  const answer = (i: number) => {
    if (!q || q.form !== "choice" || !t || !item || !store || phase !== "q") return;
    setChosen(i);
    const ok = i === q.answer;
    setCombo((c) => (ok ? c + 1 : 0));
    if (ok) {
      setPhase("right");
      stepDone(true);
    } else {
      setPhase("wrong");
      setTries((n) => n + 1);
    }
  };

  // ── 적기 문제 ──
  const blanks = useMemo(() => (q?.form === "write" ? q.sections.flatMap((s) => s.blanks) : []), [q]);
  // 4칸이면 3칸, 5칸이면 4칸 — 올림으로 하면 4칸짜리가 하나도 못 틀린다
  const need = Math.max(1, Math.round(blanks.length * PASS));
  const got = marks.filter(Boolean).length;
  const passed = phase === "mark" && got >= need;

  /** 답 맞춰 보기 — 적은 말은 답과 견줘 ○ 를 미리 매긴다. 안 적은 칸은 답을 보고 스스로 누른다 */
  const check = () => {
    if (!q || q.form !== "write") return;
    const m = grade(q.sections, typed);
    setMarks(m);
    setPhase("mark");
    setPeek(false);
    if (item?.mode === "learn" && m.filter(Boolean).length < need) setTries((n) => n + 1);
    window.scrollTo({ top: 0 });
  };
  /** 채점을 끝내고 넘어간다 */
  const finish = () => {
    if (!q || q.form !== "write" || !t || !item || !store) return;
    setCombo((c) => (passed ? c + 1 : 0));
    if (item.mode === "learn") {
      stepDone(false);
      return;
    }
    const day = today();
    const missed = blanks.filter((_, i) => !marks[i]).map((b) => b.answer);
    if (passed) {
      const s = commit(t.id, pass(recs[t.id], day));
      setResult((r) => ({ ...r, ok: r.ok + 1, miss: missed.length ? { ...r.miss, [t.id]: missed } : r.miss }));
      goNext(queue, s);
    } else {
      const s = commit(t.id, fail(recs[t.id], day));
      setResult((r) => ({ ...r, no: r.no.includes(t.id) ? r.no : [...r.no, t.id], miss: { ...r.miss, [t.id]: missed } }));
      // 틀린 토픽은 이번 묶음 끝에 한 번 더
      const qu: Item[] = queue.filter((x) => x.id === t.id && x.mode === "review").length < 2 ? [...queue, { id: t.id, mode: "review" }] : queue;
      setQueue(qu);
      goNext(qu, s);
    }
  };

  /** 배우기에서 틀린 뒤 — 같은 걸음을 다시 */
  const retry = () => {
    if (!t || !item || item.mode !== "learn") return;
    setQ(learnQuestion(t, item.step));
    setChosen(null);
    setTyped([]);
    setMarks([]);
    setPeek(q?.form === "write");
    setPhase("q");
    window.scrollTo({ top: 0 });
  };

  /** 이미 아는 토픽 — 배우기를 건너뛰고 「백지로 쓰기」만 남긴다 */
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
    const missIds = Object.keys(result.miss);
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
                복습 통과 <b className="text-emerald-600">{result.ok}</b> · 다시 볼 것 <b className="text-rose-600">{result.no.length}</b>
              </p>
              {result.learned.length > 0 && (
                <p className="mt-2 text-sm text-slate-700">
                  {result.learned.map((id) => byId.get(id)?.name).join(" · ")}
                  <span className="block text-xs text-slate-400">내일 정의 핵심어부터 다시 적어 봅니다.</span>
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
          {missIds.length > 0 && (
            <div className="mt-3 text-left">
              <p className="text-xs font-bold text-rose-600">놓친 키워드</p>
              <ul className="mt-1 space-y-1.5 text-sm">
                {missIds.map((id) => (
                  <li key={id} className="rounded-lg bg-rose-50 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-semibold text-slate-800">{byId.get(id)?.name}</span>
                      <Link href={`/commute/${d}#${id}`} className="shrink-0 text-xs text-brand-700 hover:underline">📖 읽기</Link>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-6 text-rose-900 [overflow-wrap:anywhere]">{result.miss[id].slice(0, 12).join(" · ")}</p>
                  </li>
                ))}
              </ul>
            </div>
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
  const marking = phase === "mark";
  const showCard = learn && (phase === "card" || phase === "wrong" || peek);
  const showQ = !!q && phase !== "card";
  /** 묶음마다 칸 번호가 어디서 시작하나 */
  const offsets: number[] = [];
  if (q?.form === "write") q.sections.reduce((n, s) => (offsets.push(n), n + s.blanks.length), 0);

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
        <h2 className="mt-2 text-xl font-bold leading-snug text-slate-900">{t.title}</h2>

        {showCard && (
          <div className="mt-3">
            <Study t={t} step={item.step} />
          </div>
        )}
        {learn && phase === "card" && (
          <button type="button" onClick={() => (q ? setPhase("q") : stepDone(false))} className="mt-5 block w-full rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
            {!q ? "읽었어요 →" : q.form === "write" ? "읽었어요 — 가리고 적어 보기" : "읽었어요 — 한 문제 풀기"}
          </button>
        )}

        {showQ && q && q.form === "choice" && (
          <div className={showCard ? "mt-5 border-t border-dashed border-slate-200 pt-4" : "mt-3"}>
            <p className="text-[17px] font-bold leading-7 text-slate-900">{q.prompt}</p>
            {q.body && (
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-3 text-[16px] leading-8 text-slate-800">
                <Bold text={q.body} />
              </p>
            )}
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
            {phase === "q" && !peek && (
              <button type="button" onClick={() => setPeek(true)} className="mt-3 block w-full text-center text-sm text-brand-700 underline decoration-brand-200 underline-offset-2">
                🔎 카드 다시 보기
              </button>
            )}
          </div>
        )}

        {showQ && q && q.form === "write" && (
          <div className={showCard ? "mt-5 border-t border-dashed border-slate-200 pt-4" : "mt-3"}>
            {marking ? (
              <div className={`rounded-xl px-3 py-2.5 text-[15px] leading-7 ${passed ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"}`}>
                <p className="font-bold">
                  키워드 {got} / {blanks.length} {passed ? "— 통과" : `— ${need}개는 맞혀야 해요`}
                </p>
                <p className="text-xs text-slate-600">적지 않고 떠올린 것은 아래 답을 보고, 맞힌 키워드를 눌러 ○ 로 바꾸세요.</p>
              </div>
            ) : (
              <>
                <p className="text-[16px] font-bold leading-7 text-slate-900">{q.prompt}</p>
                <p className="mt-0.5 text-xs text-slate-500">적기 어려우면 속으로 떠올린 뒤 「답 맞춰 보기」를 누르세요. 띄어쓰기는 안 봅니다.</p>
              </>
            )}
            {q.sections.map((sec, si) => {
              const from = offsets[si];
              const mine = typed.slice(from, from + sec.blanks.length).filter((x) => x?.trim());
              return (
                <div key={si} className="mt-4">
                  <p className="text-[13px] font-bold text-brand-800">{sec.title}</p>
                  {sec.text && <p className="mt-1 rounded-xl bg-slate-50 px-3 py-2.5 text-[16px] leading-8 text-slate-800">{sec.text}</p>}
                  {marking && sec.any && mine.length > 0 && <p className="mt-1 text-xs text-slate-500 [overflow-wrap:anywhere]">내가 적은 것 — {mine.join(" · ")}</p>}
                  <ul className="mt-1.5 space-y-1.5">
                    {sec.blanks.map((b, bi) => {
                      const i = from + bi;
                      const no = sec.text ? CIRC[bi] : sec.blanks.length > 1 ? `${bi + 1}` : "";
                      if (!marking)
                        return (
                          <li key={bi}>
                            {b.hint && <p className="mb-1 text-[15px] leading-7 text-slate-700">{b.hint}</p>}
                            <div className="flex items-center gap-2">
                              {no && <span className="w-5 shrink-0 text-center text-sm font-bold text-slate-400">{no}</span>}
                              {b.answer.length > 30 ? (
                                <textarea rows={3}
                                  value={typed[i] ?? ""}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setTyped((prev) => {
                                      const next = prev.slice();
                                      next[i] = v;
                                      return next;
                                    });
                                  }}
                                  placeholder={b.hint && !sec.text ? "이름" : "적거나 속으로 떠올리기"}
                                  autoComplete="off"
                                  autoCapitalize="off"
                                  autoCorrect="off"
                                  spellCheck={false}
                                                                  aria-label={`${sec.title} ${bi + 1}`}
                                  className="min-w-0 flex-1 resize-none rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-[16px] text-slate-900 outline-none placeholder:text-slate-300 focus:border-brand-500"
                                />
                              ) : (
                                <input
                                  value={typed[i] ?? ""}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setTyped((prev) => {
                                      const next = prev.slice();
                                      next[i] = v;
                                      return next;
                                    });
                                  }}
                                  placeholder={b.hint && !sec.text ? "이름" : "적거나 속으로 떠올리기"}
                                  autoComplete="off"
                                  autoCapitalize="off"
                                  autoCorrect="off"
                                  spellCheck={false}
                                  enterKeyHint="next"
                                  aria-label={`${sec.title} ${bi + 1}`}
                                  className="min-w-0 flex-1 rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-[16px] text-slate-900 outline-none placeholder:text-slate-300 focus:border-brand-500"
                                />
                              )}
                            </div>
                          </li>
                        );
                      const ok = !!marks[i];
                      const wrote = !sec.any ? typed[i]?.trim() : "";
                      return (
                        <li key={bi}>
                          <button
                            type="button"
                            onClick={() =>
                              setMarks((prev) => {
                                const next = prev.slice();
                                next[i] = !next[i];
                                return next;
                              })
                            }
                            aria-pressed={ok}
                            className={`flex w-full items-start gap-2 rounded-xl border-2 px-3 py-2 text-left ${ok ? "border-emerald-400 bg-emerald-50" : "border-rose-200 bg-white"}`}
                          >
                            <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm font-bold ${ok ? "bg-emerald-500 text-white" : "bg-rose-100 text-rose-600"}`}>{ok ? "○" : "✗"}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[16px] font-semibold leading-7 text-slate-900 [overflow-wrap:anywhere]">
                                {no && <span className="mr-1 text-slate-400">{no}</span>}
                                {b.answer}
                              </span>
                              {b.hint && <span className="block text-[13px] leading-6 text-slate-500">{b.hint}</span>}
                              {wrote && !ok && <span className="block text-[13px] leading-6 text-rose-600">내가 적은 것 — {wrote}</span>}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
            {!marking && (
              <button type="button" onClick={check} className="mt-5 block w-full rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
                답 맞춰 보기
              </button>
            )}
            {!marking && learn && !peek && (
              <button type="button" onClick={() => setPeek(true)} className="mt-3 block w-full text-center text-sm text-brand-700 underline decoration-brand-200 underline-offset-2">
                🔎 카드 다시 보기
              </button>
            )}
            {marking && got < blanks.length && (
              <button type="button" onClick={() => setMarks(blanks.map(() => true))} className="mt-3 block w-full text-center text-sm text-slate-500 underline decoration-slate-200 underline-offset-2">
                전부 떠올렸어요 — 모두 ○
              </button>
            )}
            {marking && (
              <p className="mt-3 text-xs text-slate-600">
                {learn
                  ? passed
                    ? stepNo === steps.length
                      ? "배우기 끝 — 내일 정의 핵심어부터 다시 적어 봅니다."
                      : `다음은 ${LEARN_LABEL[steps[stepNo]]}.`
                    : "괜찮아요 — 카드를 다시 보고 한 번 더 적어 보세요."
                  : passed
                    ? lv >= MAX_LV
                      ? "외운 토픽 — 두 주 넘게 뒤에 다시 확인합니다."
                      : `${GAP[Math.min(lv + 1, MAX_LV)]}일 뒤에 도움말을 줄여 다시 묻습니다.`
                    : "이번 묶음 끝에 한 번 더 나옵니다."}
              </p>
            )}
            {marking && !learn && (
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <Link href={`/commute/${d}#${t.id}`} className="text-brand-700 hover:underline">📖 이 토픽 읽기</Link>
                <Link href={explainHref(t.title)} className="text-brand-700 hover:underline">💡 토픽 설명·답안지</Link>
              </p>
            )}
          </div>
        )}

        {done && (
          <div className={`mt-4 rounded-xl px-3 py-3 text-[15px] leading-7 ${phase === "right" ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"}`}>
            <p className="font-bold">{phase === "right" ? "맞았어요" : "괜찮아요 — 위 카드를 다시 보고 한 번 더"}</p>
            {q?.form === "choice" && q.note && <p className="mt-1">{q.note}</p>}
            {phase === "right" && stepNo < steps.length && <p className="mt-1 text-xs text-slate-600">다음은 {LEARN_LABEL[steps[stepNo]]}.</p>}
          </div>
        )}
      </div>

      {learn && phase === "card" && stepNo === 1 && (
        <button type="button" onClick={skip} className="mt-3 block w-full text-center text-xs text-slate-400 underline decoration-slate-200 underline-offset-2">
          이미 아는 토픽이에요 — 배우기 건너뛰기
        </button>
      )}
      <Controls pri={pri} onPri={changePri} onReset={reset} />

      {(done || marking) && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="mx-auto flex max-w-xl gap-2">
            {learn && (phase === "wrong" || (marking && !passed)) ? (
              <>
                {tries >= (marking ? 1 : 2) && (
                  <button type="button" onClick={() => stepDone(false)} className="rounded-2xl border border-slate-300 px-4 py-3.5 text-sm font-semibold text-slate-600">
                    넘어가기
                  </button>
                )}
                <button type="button" onClick={retry} className="flex-1 rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
                  {marking ? "다시 적어 보기" : "다시 풀기"}
                </button>
              </>
            ) : (
              <button type="button" onClick={() => (marking ? finish() : goNext())} className="flex-1 rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold text-white">
                {pos + 1 >= queue.length && (!marking || passed || learn) ? "결과 보기" : "다음 →"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
