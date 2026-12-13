import "server-only";
import questions from "@/data/questions.json";
import { PEER_ANSWERS, type PeerAnswer } from "@/data/peerAnswers";
import type { MyNote } from "@/data/myNotes";
import { answersForQuestion, isSameQuestion, topicChips } from "@/lib/questionAnswers";
import { matchSubnoteTitle } from "@/lib/matchSubnote";
import { freqOf, freqTier, prioOf, myNotesForQuestion, oddsTier, oddsInfo, ODDS, type Tier, type Prio } from "@/lib/questionMeta";
import { kindOf, roundOf, questionCore, type ExamKind } from "@/lib/questionText";
import { DOMAINS } from "@/lib/domains";

/**
 * 매일 5문제 — 1교시형 4문제 + 2교시형 1문제(2026-12-13 "암기연습 삭제하고 매일 1교시형 4개 2교시형 1개 풀이로 문제 내주는 메뉴 가자").
 *
 * 문제는 지어내지 않는다 — 문제은행 문항 가운데
 *  ① 해설집·모범답안이 그 문항에 직접 걸려 있고(다 쓰고 나서 맞춰 볼 풀이가 있다)
 *  ② 13과목 중 하나이며
 *  ③ 토픽 중요도(교재 ★)가 상·중이거나 빈출이 상·중인 것만 낸다.
 * 같은 문장은 한 번만(가장 최근 문항). 날짜가 같으면 누가 언제 열어도 같은 문제가 나온다(기기끼리도 같다).
 * 1교시 4문제는 과목이 서로 다르게 묶는다. 문제은행·답안이 바뀌면 묶음 차례도 달라진다.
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
export type DailySet = { date: string; day: number; main: DailyQuestion[]; spare: DailyQuestion[]; pool: { one: number; two: number } };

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

const DOMAIN_SET = new Set(DOMAINS.map((d) => d.label));
const LINKED = (() => {
  const s = new Set<string>();
  for (const a of PEER_ANSWERS) for (const id of a.questionIds ?? []) s.add(id);
  return s;
})();

const POOLS = (() => {
  const ok = (questions as Q[]).filter(
    (q) =>
      typeof q.text === "string" &&
      (q.source || q.kind) &&
      LINKED.has(q.id) &&
      DOMAIN_SET.has(q.category) &&
      // 다음 본시험에 나올 가능성이 높은 토픽(위 200개)의 문항만 — 2026-12-13 "이 기준으로 문제은행 운영해"
      (oddsTier(q.id) === "상" || oddsTier(q.id) === "중"),
  );
  // 같은 문장은 한 번만 — 뒤에 실린(대개 더 최근) 문항을 남긴다
  const byCore = new Map<string, Q>();
  for (const q of ok) byCore.set(questionCore(q.text) + "|" + (q.period === "1교시" ? 1 : 2), q);
  const uniq = [...byCore.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  const one = shuffled(uniq.filter((q) => q.period === "1교시"), 20270101);
  const two = shuffled(uniq.filter((q) => q.period !== "1교시"), 20270102);
  // 1교시 — 과목이 서로 다른 4문제씩 묶는다(앞에서부터, 아직 안 쓴 것 가운데 과목이 안 겹치는 것)
  const blocks: Q[][] = [];
  const left = one.slice();
  while (left.length >= 4) {
    const block: Q[] = [];
    const cats = new Set<string>();
    for (let i = 0; i < left.length && block.length < 4; ) {
      if (!cats.has(left[i].category)) {
        cats.add(left[i].category);
        block.push(left.splice(i, 1)[0]);
      } else i++;
    }
    // 남은 과목이 넷이 안 되면 과목이 겹쳐도 채운다
    while (block.length < 4 && left.length) block.push(left.shift()!);
    if (block.length === 4) blocks.push(block);
  }
  return { blocks, two, one: one.length };
})();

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

const EPOCH = Date.UTC(2026, 11, 1);
/** 「YYYY-MM-DD」 → 그날의 5문제. 날짜 꼴이 아니면 null */
export function dailySet(date: string): DailySet | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (Number.isNaN(t)) return null;
  const day = Math.round((t - EPOCH) / 86400000);
  const { blocks, two } = POOLS;
  if (!blocks.length || !two.length) return null;
  const mod = (n: number, k: number) => ((n % k) + k) % k;
  const b = blocks[mod(day, blocks.length)];
  // 바꿔 풀 문제 — 한참 뒤에 나올 묶음에서 가져온다(내일 문제를 미리 쓰지 않게)
  const sb = blocks[mod(day + Math.floor(blocks.length / 2), blocks.length)];
  const main = [...b, two[mod(day, two.length)]].map(pack);
  const spare = [...sb.slice(0, 2), two[mod(day + Math.floor(two.length / 2), two.length)]].map(pack);
  return { date, day, main, spare, pool: { one: POOLS.one, two: two.length } };
}
