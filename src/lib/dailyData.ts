import "server-only";
import questions from "@/data/questions.json";
import { PEER_ANSWERS, type PeerAnswer } from "@/data/peerAnswers";
import type { MyNote } from "@/data/myNotes";
import { answersForQuestion, isSameQuestion, topicChips } from "@/lib/questionAnswers";
import { matchSubnoteTitle } from "@/lib/matchSubnote";
import { freqOf, freqTier, prioOf, myNotesForQuestion, oddsTier, oddsInfo, ODDS, courseFix, type Tier, type Prio } from "@/lib/questionMeta";
import { kindOf, roundOf, questionCore, type ExamKind } from "@/lib/questionText";
import { DOMAINS } from "@/lib/domains";

/**
 * 매일 5문제 — 1교시형 4문제 + 2교시형 1문제(2026-12-13 "암기연습 삭제하고 매일 1교시형 4개 2교시형 1개 풀이로 문제 내주는 메뉴 가자").
 * 같은 날 "매일 5문제는 도메인별로" — 과목을 고르면 그 과목 문제만, 과목마다 0번 묶음부터 차례대로 낸다(「섞어서」도 한 갈래로 남겼다).
 *
 * 문제는 지어내지 않는다 — 문제은행의 13과목 문항 가운데
 *  ① 다음 본시험 출제 가능성 상·중 토픽이고 ② 해설집·모범답안이 그 문항에 직접 걸린 것을 전부 낸다.
 *  과목에 그런 문항이 모자라면(확률·통계 · 알고리즘 · 자료구조 …) 풀이가 있는 문항 → 중요도·빈출 상·중 문항 차례로 1교시형 28 · 2교시형 7문제까지 채운다.
 * 같은 문장은 한 번만. 묶음 차례는 고정 씨앗으로 섞은 것이라 같은 과목·같은 번호면 누가 열어도 같은 문제다.
 * 한 묶음의 1교시형 4문제는 토픽이 서로 다르게(섞어서는 과목이 서로 다르게) 묶는다. 문제은행·답안이 바뀌면 묶음 차례도 달라진다.
 */
type Q = {
  id: string;
  period: string;
  category: string;
  text: string;
  source?: string;
  kind?: ExamKind;
  round?: string;
  cohort?: string;
  date?: string;
};

export type DailyQuestion = {
  id: string;
  /** 「1」 = 1교시형(용어형), 「2」 = 2교시형(서술형) */
  type: "1" | "2";
  text: string;
  period: string;
  category: string;
  kind: ExamKind;
  round: string;
  prio: Prio;
  tier: Tier;
  freq: number;
  /** 다음 본시험 출제 가능성 — 걸린 토픽과 순위 */
  odds: { round: number; tier: "상" | "중"; topic: string; rank: number } | null;
  /** 답안지 템플릿이 있는 교재 토픽 */
  template: string | null;
  chips: string[];
  answers: PeerAnswer[];
  /** 이 문제의 풀이(직접 걸렸거나 문구가 같은 답안) id */
  same: string[];
  notes: MyNote[];
};
export type DailySet = {
  /** 과목 코드(CA·OS …) 또는 「ALL」(섞어서) */
  code: string;
  label: string;
  /** 몇 번째 묶음인가(0부터) — 묶음 수를 넘으면 한 바퀴 돌아 처음부터 */
  i: number;
  sets: number;
  main: DailyQuestion[];
  spare: DailyQuestion[];
  /** one·two = 이 과목에서 도는 문항 수, strict = 그중 「가능성 상·중 + 풀이」 조건을 채운 수 */
  pool: { one: number; two: number; strict: { one: number; two: number } };
};

/** 같은 씨앗이면 늘 같은 차례 — 날짜가 같으면 같은 문제가 나와야 한다 */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled<T>(arr: T[], seed: number): T[] {
  const a = arr.slice();
  const r = rng(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const DOMAIN_CODE = new Map<string, string>(DOMAINS.map((d) => [d.label, d.code]));
const LABEL_OF = new Map<string, string>(DOMAINS.map((d) => [d.code, d.label]));
const LINKED = (() => {
  const s = new Set<string>();
  for (const a of PEER_ANSWERS) for (const id of a.questionIds ?? []) s.add(id);
  return s;
})();

/** 「섞어서」(과목을 가리지 않는 묶음) 열쇠 */
export const MIX = "ALL";
/** 과목마다 적어도 이만큼은 채운다 — 1교시형 28문제(7묶음) · 2교시형 7문제 */
const MIN_ONE = 28;
const MIN_TWO = 7;

type Pool = { blocks: Q[][]; two: Q[]; one: number; strict: { one: number; two: number } };

const hot = (q: Q) => oddsTier(q.id) === "상" || oddsTier(q.id) === "중";
const known = (q: Q) => prioOf(q.id) === "상" || prioOf(q.id) === "중" || freqTier(q.id) !== "하";
/**
 * 문항 등급 — 낮을수록 먼저 낸다.
 * 0 가능성 상·중 + 풀이(직접 걸린 해설·답안) · 1 풀이 + 중요도·빈출 상·중 · 2 풀이만 · 3 풀이 없음 + 가능성 상·중 · 4 중요도·빈출 상·중 · 5 나머지
 */
const grade = (q: Q) => (LINKED.has(q.id) ? (hot(q) ? 0 : known(q) ? 1 : 2) : hot(q) ? 3 : known(q) ? 4 : 5);

/** 앞에서부터 4문제씩, 한 묶음 안에서 `key` 가 겹치지 않게(겹치는 것만 남으면 그대로 채운다) */
function blocksOf(list: Q[], key: (q: Q) => string): Q[][] {
  const blocks: Q[][] = [];
  const left = list.slice();
  while (left.length >= 4) {
    const block: Q[] = [];
    const used = new Set<string>();
    for (let i = 0; i < left.length && block.length < 4; ) {
      const k = key(left[i]);
      if (!used.has(k)) {
        used.add(k);
        block.push(left.splice(i, 1)[0]);
      } else i++;
    }
    while (block.length < 4 && left.length) block.push(left.shift()!);
    if (block.length === 4) blocks.push(block);
  }
  return blocks;
}

const POOLS: Record<string, Pool> = (() => {
  // 과목 = 문항에 걸린 교재 토픽의 과목(적힌 과목과 다르면 토픽 쪽 — 과목이 비었거나 「신기술」인 문항도 토픽이 걸리면 들어온다)
  const ok = (questions as Q[])
    .filter((q) => typeof q.text === "string" && (q.source || q.kind))
    .map((q) => {
      const code = courseFix(q.id) ?? DOMAIN_CODE.get(q.category);
      return code ? { ...q, category: LABEL_OF.get(code)! } : null;
    })
    .filter((q): q is Q => !!q);
  // 같은 문장은 한 번만 — 등급이 좋은 문항을, 같으면 뒤에 실린(대개 더 최근) 문항을 남긴다
  const byCore = new Map<string, Q>();
  for (const q of ok) {
    const k = questionCore(q.text) + "|" + (q.period === "1교시" ? 1 : 2);
    const had = byCore.get(k);
    if (!had || grade(q) <= grade(had)) byCore.set(k, q);
  }
  const uniq = [...byCore.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  // 한 묶음에 같은 토픽이 겹치지 않게 — 문항에 걸린 교재 토픽(없으면 가능성 순위의 토픽)
  const topicKey = (q: Q) => matchSubnoteTitle(q.text) ?? oddsInfo(q.id)?.topic ?? q.id;

  const out: Record<string, Pool> = {};
  // 섞어서 — 가능성 상·중 + 풀이 있는 문항만, 한 묶음에 과목이 서로 다른 4문제
  const strict = uniq.filter((q) => grade(q) === 0);
  const mixOne = shuffled(strict.filter((q) => q.period === "1교시"), 20270101);
  const mixTwo = shuffled(strict.filter((q) => q.period !== "1교시"), 20270102);
  const mixBlocks = blocksOf(mixOne, (q) => q.category);
  out[MIX] = { blocks: mixBlocks, two: mixTwo, one: mixOne.length, strict: { one: mixBlocks.length * 4, two: mixTwo.length } };

  // 과목별 — 등급 0 을 전부, 모자라면 다음 등급에서 채운다. 한 묶음에 토픽이 서로 다른 4문제
  DOMAINS.forEach((d, di) => {
    const mine = uniq.filter((q) => q.category === d.label);
    const pick = (list: Q[], min: number, seed: number) => {
      const got: Q[] = [];
      for (let g = 0; g <= 5; g++) {
        const tier = shuffled(list.filter((q) => grade(q) === g), seed + g);
        if (g === 0) got.push(...tier);
        else if (got.length < min) got.push(...tier.slice(0, min - got.length));
      }
      return got;
    };
    const ones = mine.filter((q) => q.period === "1교시");
    const twos = mine.filter((q) => q.period !== "1교시");
    const one = pick(ones, MIN_ONE, 20270200 + di * 20);
    const two = pick(twos, MIN_TWO, 20270210 + di * 20);
    const blocks = blocksOf(one, topicKey);
    out[d.code] = {
      blocks,
      two,
      one: one.length,
      strict: { one: blocks.flat().filter((q) => grade(q) === 0).length, two: two.filter((q) => grade(q) === 0).length },
    };
  });
  return out;
})();

/** 과목 고르기 줄 — 과목마다 묶음 수 */
export type DailyDomain = { code: string; label: string; sets: number; one: number; two: number };
export function dailyDomains(): DailyDomain[] {
  const row = (code: string, label: string): DailyDomain => {
    const p = POOLS[code];
    return { code, label, sets: p.blocks.length, one: p.blocks.length * 4, two: p.two.length };
  };
  return [...DOMAINS.map((d) => row(d.code, d.label)), row(MIX, "섞어서")];
}

function pack(q: Q): DailyQuestion {
  const found = answersForQuestion(q.text, q.id, q.period);
  const same = found.filter((a) => isSameQuestion(a, q.text, q.id));
  // 풀이(같은 문제)를 전부, 그 밖의 같은 토픽 답안은 몇 편만 — 응답이 커지지 않게
  const rest = found.filter((a) => !same.includes(a)).slice(0, 6);
  return {
    id: q.id,
    type: q.period === "1교시" ? "1" : "2",
    text: q.text,
    period: q.period,
    category: q.category,
    kind: kindOf(q),
    round: roundOf(q),
    prio: prioOf(q.id),
    tier: freqTier(q.id),
    freq: freqOf(q.id),
    odds: (() => {
      const o = oddsInfo(q.id);
      return o ? { round: ODDS.round, tier: o.rank <= ODDS.top.상 ? "상" : "중", topic: o.topic, rank: o.rank } : null;
    })(),
    template: matchSubnoteTitle(q.text) ?? null,
    chips: topicChips(q.text),
    answers: [...same, ...rest],
    same: same.map((a) => a.id),
    notes: myNotesForQuestion(q.id),
  };
}

const mod = (n: number, k: number) => ((n % k) + k) % k;
/** 과목(또는 「섞어서」)의 i번째 묶음 — 끝까지 가면 처음으로 돌아온다. 없는 과목·번호면 null */
export function dailySet(code: string, i: number): DailySet | null {
  const p = POOLS[code];
  if (!p || !Number.isInteger(i) || i < 0 || i > 100000) return null;
  const { blocks, two } = p;
  if (!blocks.length || !two.length) return null;
  const b = blocks[mod(i, blocks.length)];
  // 바꿔 풀 문제 — 한참 뒤에 나올 묶음에서 가져온다(바로 다음 묶음을 미리 쓰지 않게)
  const sb = blocks[mod(i + Math.max(1, Math.floor(blocks.length / 2)), blocks.length)];
  const main = [...b, two[mod(i, two.length)]].map(pack);
  const st = two[mod(i + Math.max(1, Math.floor(two.length / 2)), two.length)];
  const mainIds = new Set(main.map((q) => q.id));
  const spare = [...sb.slice(0, 2), st].filter((q) => !mainIds.has(q.id)).map(pack);
  const label = code === MIX ? "섞어서" : DOMAINS.find((d) => d.code === code)!.label;
  return { code, label, i, sets: blocks.length, main, spare, pool: { one: blocks.length * 4, two: two.length, strict: p.strict } };
}
