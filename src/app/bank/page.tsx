"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader, Button } from "@/components/ui";
import ShareButton from "@/components/ShareButton";
import CopyButton from "@/components/CopyButton";
import questions from "@/data/questions.json";
import PeerAnswers from "@/components/PeerAnswers";
import { isSameQuestion, answersForQuestion, topicChips } from "@/lib/questionAnswers";
import { matchSubnoteTitle } from "@/lib/matchSubnote";
import { TIERS, type Tier, PRIOS, type Prio, freqTier, prioOf, FREQ_DESC, PRIO_STARS, ODDS, ODDS_TIERS, type OddsTier, oddsTier } from "@/lib/questionMeta";
import { QuestionBadges, QuestionMyNotes } from "@/components/QuestionMeta";
import { kindOf, roundOf } from "@/lib/questionText";
import { DOMAINS } from "@/lib/domains";
import { explainHref } from "@/lib/links";

type Q = {
  id: string;
  period: string;
  category: string;
  text: string;
  source?: string;
  kind?: "기출" | "셀테" | "모의고사" | "NS모의" | "파이널";
  round?: string;
  /** NS 주간 모의고사 기수 — 「07주차」만으론 몇 기인지 모른다 */
  cohort?: string;
  image?: string;
  imageLabel?: string;
};

// 출처(회차/주차)가 있는 문제 = 기출·셀테·모의고사 전부.
const POOL = (questions as Q[]).filter((q) => q.source || q.kind);
// NS 주간 모의고사가 지금 치르는 시험이라 맨 앞.
// 파이널(ITPE Final Round) 3,665문항이 빠져 있었다(2026-10-11 검수).
const KINDS = ["NS모의", "기출", "모의고사", "파이널", "셀테"] as const;
const KIND_BADGE: Record<string, string> = {
  기출: "bg-amber-100 text-amber-700",
  모의고사: "bg-rose-100 text-rose-700",
  NS모의: "bg-sky-100 text-sky-700",
  셀테: "bg-violet-100 text-violet-700",
  파이널: "bg-emerald-100 text-emerald-700",
};

// 교시 모드: 1교시(용어형) / 2교시(서술형 — 2·3·4교시 포함).
const MODES = [
  { key: "1교시", label: "1교시 (용어형)", periods: ["1교시"], presets: [6, 10, 13], def: 10 },
  {
    key: "2교시",
    label: "2교시 (서술형)",
    periods: ["2교시", "3교시", "4교시"],
    presets: [3, 4, 6],
    def: 4,
  },
] as const;

// 과목(도메인) — 13과목 + 모의·파이널에 아직 남은 「신기술」 + 과목이 빈 「미분류」(2026-11-09 "문제은행도 도메인 선택 가능하게 해줘")
const DOMAIN_LABELS = DOMAINS.map((d) => d.label);
const DOMAIN_KEYS = [...DOMAIN_LABELS, "신기술", "미분류"] as const;
const domKey = (q: Q) => (DOMAIN_LABELS.includes(q.category) ? q.category : q.category === "신기술" ? "신기술" : "미분류");

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const ODDS_DEFAULT: OddsTier[] = ["상", "중"];
const ODDS_DESC: Record<OddsTier, string> = {
  상: `위 ${ODDS.top.상}개 토픽`,
  중: `${ODDS.top.상 + 1}~${ODDS.top.중}위`,
  하: "그 밖의 토픽",
  "토픽 밖": "토픽에 안 걸림",
};

/** 거르기 묶음마다 붙는 「전체 켜기 · 전체 끄기」(2026-12-13 "필터 각각 전체 끄기가 있어야") — 다 끄고 볼 것만 하나씩 켠다 */
function AllToggle({ size, total, onAll, onNone }: { size: number; total: number; onAll: () => void; onNone: () => void }) {
  const cls = (dim: boolean) =>
    `rounded-md border px-2 py-[3px] text-[11px] font-semibold transition ${
      dim ? "cursor-default border-slate-100 text-slate-300" : "border-slate-300 text-slate-600 hover:bg-slate-100"
    }`;
  return (
    <span className="inline-flex shrink-0 gap-1">
      <button type="button" onClick={onAll} disabled={size === total} className={cls(size === total)}>
        전체 켜기
      </button>
      <button type="button" onClick={onNone} disabled={size === 0} className={cls(size === 0)}>
        전체 끄기
      </button>
    </span>
  );
}

export default function BankPage() {
  const [mode, setMode] = useState<(typeof MODES)[number]>(MODES[0]);
  const [count, setCount] = useState<number>(MODES[0].def);
  const [srcs, setSrcs] = useState<Set<string>>(new Set(KINDS));
  const [tiers, setTiers] = useState<Set<Tier>>(new Set(TIERS));
  const [prios, setPrios] = useState<Set<Prio>>(new Set(PRIOS));
  const [doms, setDoms] = useState<Set<string>>(new Set(DOMAIN_KEYS));
  // 다음 본시험 출제 가능성 — 처음엔 상·중만 켠다(2026-12-13 "이 기준으로 문제은행 운영해")
  const [odds, setOdds] = useState<Set<OddsTier>>(new Set(ODDS_DEFAULT));
  const [drawn, setDrawn] = useState<Q[]>([]);
  const [drew, setDrew] = useState(false);

  // 현재 조건(교시·출처)에 맞는 후보 풀.
  const candidates = useMemo(
    () =>
      POOL.filter(
        (q) =>
          (mode.periods as readonly string[]).includes(q.period) &&
          srcs.has(kindOf(q)) &&
          tiers.has(freqTier(q.id)) &&
          prios.has(prioOf(q.id)) &&
          doms.has(domKey(q)) &&
          odds.has(oddsTier(q.id)),
      ),
    [mode, srcs, tiers, prios, doms, odds],
  );

  function draw() {
    setDrawn(shuffle(candidates).slice(0, Math.min(count, candidates.length)));
    setDrew(true);
  }

  function toggleSrc(k: string) {
    const next = new Set(srcs);
    next.has(k) ? next.delete(k) : next.add(k);
    setSrcs(next);
  }

  function toggleOdds(t: OddsTier) {
    const next = new Set(odds);
    next.has(t) ? next.delete(t) : next.add(t);
    setOdds(next);
  }

  function toggleTier(t: Tier) {
    const next = new Set(tiers);
    next.has(t) ? next.delete(t) : next.add(t);
    setTiers(next);
  }

  function toggleDom(d: string) {
    const next = new Set(doms);
    next.has(d) ? next.delete(d) : next.add(d);
    setDoms(next);
  }
  /** 한 과목만 — 칩을 더블클릭하면 그 과목만 켠다 */
  const onlyDom = (d: string) => setDoms(new Set([d]));

  function togglePrio(t: Prio) {
    const next = new Set(prios);
    next.has(t) ? next.delete(t) : next.add(t);
    setPrios(next);
  }

  const inScope = (q: Q) => (mode.periods as readonly string[]).includes(q.period) && srcs.has(kindOf(q)) && doms.has(domKey(q));

  function pickMode(m: (typeof MODES)[number]) {
    setMode(m);
    setCount(m.def);
    setDrew(false);
    setDrawn([]);
  }


  return (
    <div>
      <PageHeader
        title="🏦 문제은행"
        desc="교시와 문항 수를 고르면 NS·기출·모의고사·파이널·셀테에서 랜덤으로 뽑아 실전처럼 출제합니다."
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        {/* 교시 */}
        <div className="mb-4">
          <div className="mb-2 text-xs font-semibold text-slate-500">교시</div>
          <div className="inline-flex flex-wrap gap-2">
            {MODES.map((m) => (
              <button
                key={m.key}
                onClick={() => pickMode(m)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  mode.key === m.key
                    ? "bg-brand-600 text-white"
                    : "border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* 출처 */}
        <div className="mb-4">
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500">
            <span>출처 (뽑을 곳)</span>
            <AllToggle size={srcs.size} total={KINDS.length} onAll={() => setSrcs(new Set(KINDS))} onNone={() => setSrcs(new Set())} />
          </div>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => {
              const on = srcs.has(k);
              const n = POOL.filter(
                (q) => (mode.periods as readonly string[]).includes(q.period) && kindOf(q) === k,
              ).length;
              return (
                <button
                  key={k}
                  onClick={() => toggleSrc(k)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    on
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-200 text-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {on ? "✓ " : ""}
                  {k} <span className="opacity-60">({n})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 다음 본시험 출제 가능성 — 재 본 규칙(최근 1년 모의·파이널 반복 · 기출 단골 · 직전 회차 · 교재 중요도)으로 매긴 토픽 순위 */}
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50/60 p-3">
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-600">
            <span>
              🎯 {ODDS.round}회 출제 가능성{" "}
              <span className="font-normal text-slate-500">· 토픽마다 최근 1년 모의·파이널 · 기출 누적 · 직전 회차 · 교재 중요도로 매긴 순위</span>
            </span>
            <AllToggle size={odds.size} total={ODDS_TIERS.length} onAll={() => setOdds(new Set(ODDS_TIERS))} onNone={() => setOdds(new Set())} />
          </div>
          <div className="flex flex-wrap gap-2">
            {ODDS_TIERS.map((t) => {
              const on = odds.has(t);
              const n = POOL.filter(
                (q) => inScope(q) && tiers.has(freqTier(q.id)) && prios.has(prioOf(q.id)) && oddsTier(q.id) === t,
              ).length;
              return (
                <button
                  key={t}
                  onClick={() => toggleOdds(t)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    on ? "border-amber-500 bg-amber-100 text-amber-900" : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {on ? "✓ " : ""}
                  {t} <span className="font-normal opacity-70">{ODDS_DESC[t]}</span> <span className="opacity-60">({n})</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            되짚어 보기({ODDS.bt.from}~{ODDS.bt.to}회, 그 시험 전 자료만으로 매긴 순위): 31문항 가운데 「상」 토픽에서 평균 {ODDS.bt.상}문항, 「상+중」 토픽에서{" "}
            {ODDS.bt.중}문항이 나왔다. 본시험은 같은 문장을 다시 내지 않는다 — 문항이 아니라 <b>토픽</b>이 나올 가능성이다. 31문항 중 9~10문항은 어느
            토픽에도 안 걸리는 새 주제라 이 순위로 못 짚는다.
          </p>
        </div>

        {/* 과목 — 클릭은 켜고 끄기, 더블클릭은 그 과목만 */}
        <div className="mb-4">
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500">
            <span>
              과목 <span className="font-normal text-slate-400">· 클릭 = 켜고 끄기 · 더블클릭 = 그 과목만</span>
            </span>
            <AllToggle size={doms.size} total={DOMAIN_KEYS.length} onAll={() => setDoms(new Set(DOMAIN_KEYS))} onNone={() => setDoms(new Set())} />
          </div>
          <div className="flex flex-wrap gap-2">
            {DOMAIN_KEYS.map((d) => {
              const on = doms.has(d);
              const n = POOL.filter(
                (q) => (mode.periods as readonly string[]).includes(q.period) && srcs.has(kindOf(q)) && tiers.has(freqTier(q.id)) && prios.has(prioOf(q.id)) && odds.has(oddsTier(q.id)) && domKey(q) === d,
              ).length;
              if (!n && (d === "신기술" || d === "미분류")) return null;
              return (
                <button
                  key={d}
                  onClick={() => toggleDom(d)}
                  onDoubleClick={() => onlyDom(d)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    on
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 text-slate-400 hover:bg-slate-50"
                  } ${d === "미분류" || d === "신기술" ? "border-dashed" : ""}`}
                >
                  {on ? "✓ " : ""}
                  {d} <span className="opacity-60">({n})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 토픽 중요도 — 교재 Priority. 빈출과 다른 축(2026-11-01 "빈출과 토픽 중요도가 분리되어야지") */}
        <div className="mb-4">
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500">
            <span>
              토픽 중요도 <span className="font-normal text-slate-400">· 교재 CONTENTS Priority(★★★ 상 · ★★ 중 · ★ 하)</span>
            </span>
            <AllToggle size={prios.size} total={PRIOS.length} onAll={() => setPrios(new Set(PRIOS))} onNone={() => setPrios(new Set())} />
          </div>
          <div className="flex flex-wrap gap-2">
            {PRIOS.map((t) => {
              const on = prios.has(t);
              const n = POOL.filter((q) => inScope(q) && tiers.has(freqTier(q.id)) && odds.has(oddsTier(q.id)) && prioOf(q.id) === t).length;
              return (
                <button
                  key={t}
                  onClick={() => togglePrio(t)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    on ? "border-violet-500 bg-violet-50 text-violet-700" : "border-slate-200 text-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {on ? "✓ " : ""}
                  {t} <span className="font-normal opacity-70">{PRIO_STARS[t]}</span> <span className="opacity-60">({n})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 빈출 — 같은 토픽이 시험에 나온 횟수 */}
        <div className="mb-4">
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500">
            <span>
              빈출 <span className="font-normal text-slate-400">· 같은 토픽이 기출·NS·모의고사·파이널·셀테에 나온 횟수</span>
            </span>
            <AllToggle size={tiers.size} total={TIERS.length} onAll={() => setTiers(new Set(TIERS))} onNone={() => setTiers(new Set())} />
          </div>
          <div className="flex flex-wrap gap-2">
            {TIERS.map((t) => {
              const on = tiers.has(t);
              const n = POOL.filter((q) => inScope(q) && prios.has(prioOf(q.id)) && odds.has(oddsTier(q.id)) && freqTier(q.id) === t).length;
              return (
                <button
                  key={t}
                  onClick={() => toggleTier(t)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {on ? "✓ " : ""}
                  {t} <span className="font-normal opacity-70">{FREQ_DESC[t]}</span> <span className="opacity-60">({n})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 문항 수 */}
        <div className="mb-5">
          <div className="mb-2 text-xs font-semibold text-slate-500">
            문항 수 <span className="text-slate-400">· 후보 {candidates.length}문제</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {mode.presets.map((n) => (
              <button
                key={n}
                onClick={() => setCount(n)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  count === n
                    ? "bg-slate-800 text-white"
                    : "border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {n}문제
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={Math.max(1, candidates.length)}
              value={count}
              onChange={(e) =>
                setCount(Math.max(1, Math.min(Number(e.target.value) || 1, candidates.length)))
              }
              className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
            />
          </div>
        </div>

        <Button onClick={draw} disabled={candidates.length === 0}>
          {drew ? "🔀 다시 뽑기" : "🎲 문제 뽑기"}
        </Button>
        {candidates.length === 0 && (
          <p className="mt-2 text-xs text-rose-500">
            {(() => {
              const off = [
                srcs.size === 0 && "출처",
                doms.size === 0 && "과목",
                prios.size === 0 && "토픽 중요도",
                tiers.size === 0 && "빈출",
                odds.size === 0 && "출제 가능성",
              ].filter(Boolean);
              return off.length
                ? `${off.join(" · ")}이(가) 모두 꺼져 있어요. 뽑을 것을 하나 이상 켜 주세요.`
                : "선택한 조건에 해당하는 문제가 없어요. 출처·과목·중요도·빈출을 더 켜보세요.";
            })()}
          </p>
        )}
      </div>

      {/* 출제 결과 — 실전 시험지처럼 */}
      {drawn.length > 0 && (
        <div className="mt-6 rounded-2xl border-2 border-slate-300 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                📝 {mode.label} · 랜덤 {drawn.length}문제
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {mode.key === "1교시"
                  ? "각 문제를 용어형(약 1페이지)으로 — 실제 시험은 10문제 중 택하여 작성"
                  : "각 문제를 서술형(2~3페이지)으로 — 실제 시험은 4문제 중 택하여 작성"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <CopyButton
                label="전체 복사"
                text={
                  `[${mode.label}] 랜덤 ${drawn.length}문제\n\n` +
                  drawn.map((q, i) => `${i + 1}. ${q.text}`).join("\n\n")
                }
              />
              <ShareButton
                title="[나의 공간] 문제은행 랜덤 출제"
                text={
                  `📝 ${mode.label} 랜덤 ${drawn.length}문제\n\n` +
                  drawn.map((q, i) => `${i + 1}. ${q.text.split("\n")[0]}`).join("\n")
                }
              />
            </div>
          </div>

          <ol className="space-y-4">
            {drawn.map((q, i) => (
              <li key={q.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-800 text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">
                      {q.text}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${KIND_BADGE[kindOf(q)]}`}
                      >
                        {kindOf(q)}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                        {roundOf(q)} · {q.period}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                        {q.category}
                      </span>
                      <QuestionBadges id={q.id} />
                      <CopyButton
                        text={q.text}
                        className="ml-auto rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
                      />
                      {matchSubnoteTitle(q.text) && (
                        <Link
                          href={explainHref(matchSubnoteTitle(q.text)!)}
                          className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          📝 답안지 템플릿 →
                        </Link>
                      )}
                    </div>
                  {/* 해설집 원본 개념도 — 답안지에 6줄 내로 옮겨 그린다 */}
                  {q.image && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-emerald-700 hover:underline">
                        📐 {q.imageLabel || "해설집 개념도"} 보기
                      </summary>
                      {/* 좁은 화면에서는 글자가 작다 — 누르면 원본 크기로 열린다 */}
                      <a href={q.image} target="_blank" rel="noreferrer" className="mt-2 block">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={q.image}
                          alt={`${q.text.slice(0, 20)} 개념도`}
                          className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white"
                        />
                      </a>
                    </details>
                  )}

                    {/* 📝 내 정리·내 답안지 — 이 문항 토픽에 걸린 것 */}
                    <QuestionMyNotes id={q.id} />

                    {/* 남이 쓴 답안 — 같은 문제이거나, 같은 토픽에 걸린 실제 시험지가 있으면. */}
                    {(() => {
                      const found = answersForQuestion(q.text, q.id, q.period);
                      if (!found.length) return null;
                      return (
                        <div className="mt-2">
                          <PeerAnswers items={found} want={q.period} collapsed same={found.filter((a) => isSameQuestion(a, q.text, q.id)).map((a) => a.id)} />
                        </div>
                      );
                    })()}

                    {/* 관련 토픽 — 이 문제로 뭘 공부해야 하는지 바로 연결 */}
                    {(() => {
                      const rel = topicChips(q.text);
                      if (!rel.length) return null;
                      return (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <span className="text-[10px] font-bold text-slate-400">
                            관련 토픽
                          </span>
                          {rel.map((t) => (
                            <Link
                              key={t}
                              href={explainHref(t)}
                              className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
                            >
                              {t}
                            </Link>
                          ))}
                        </div>
                      );
                    })()}

                  </div>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-5 text-center">
            <Button onClick={draw}>🔀 다시 뽑기</Button>
          </div>
        </div>
      )}
    </div>
  );
}
