/**
 * 문항 메타 — 빈출·토픽 중요도·내 정리(scripts/build-question-freq.ts 가 만든 questionFreq.json).
 * 빈출(출제 횟수)과 중요도(교재 Priority)는 다른 축이다 — 2026-11-01 "빈출과 토픽 중요도가 분리되어야지".
 */
import meta from "@/data/questionFreq.json";
import { MY_NOTES, type MyNote } from "@/data/myNotes";

const M = meta as unknown as {
  cut: { 상: number; 중: number };
  f: Record<string, number>;
  p: Record<string, "상" | "중" | "하">;
  n: Record<string, string[]>;
  odds: {
    round: number;
    top: { 상: number; 중: number };
    base: number;
    bt: { from: number; to: number; q: number; 상: number; 중: number };
    topics: [string, number, number, number, number, number][];
  };
  o: Record<string, number>;
  c?: Record<string, string>;
};

/** 문항에 걸린 교재 토픽의 과목 코드 — 문항에 적힌 과목과 다를 때만 있다(없으면 적힌 과목이 맞다) */
export const courseFix = (id: string): string | undefined => M.c?.[id];

export const TIERS = ["상", "중", "하"] as const;
export type Tier = (typeof TIERS)[number];
/** 중요도 칸 — 교재에 없는 토픽(신기술 등)은 「교재 밖」 */
export const PRIOS = ["상", "중", "하", "교재 밖"] as const;
export type Prio = (typeof PRIOS)[number];

export const freqOf = (id: string) => M.f[id] ?? 0;
export function freqTier(id: string): Tier {
  const n = freqOf(id);
  return n >= M.cut.상 ? "상" : n >= M.cut.중 ? "중" : "하";
}
export const FREQ_DESC: Record<Tier, string> = {
  상: `${M.cut.상}회 이상`,
  중: `${M.cut.중}~${M.cut.상 - 1}회`,
  하: `${M.cut.중 - 1}회 이하`,
};
export const prioOf = (id: string): Prio => M.p[id] ?? "교재 밖";
export const PRIO_STARS: Record<Prio, string> = { 상: "★★★", 중: "★★", 하: "★", "교재 밖": "" };

const NOTE = new Map(MY_NOTES.map((n) => [n.id, n]));
/** 이 문항 토픽에 걸린 내 정리·내 답안지 */
export const myNotesForQuestion = (id: string): MyNote[] =>
  (M.n[id] ?? []).map((x) => NOTE.get(x)).filter((x): x is MyNote => !!x);

/**
 * 다음 본시험 출제 가능성(2026-12-13 "이 기준으로 문제은행 운영해") — 토픽마다 매긴 순위로 문항을 나눈다.
 *  상 = 가능성 순위 위 50개 토픽의 문항 · 중 = 51~200위 · 하 = 그 밖의 교재 토픽 · 「토픽 밖」 = 교재 토픽에 안 걸리는 문항.
 * 기준: 최근 1년 ITPE 모의·파이널에 나온 횟수 · 기출 누적 횟수 · 직전 회차·최근 1년 기출 · 교재 중요도(scripts/lib/exam-odds.ts).
 * 「그 토픽이 다음 회차에 나올 가능성」이지 이 문항이 그대로 나온다는 뜻이 아니다.
 */
export const ODDS = M.odds;
export const ODDS_TIERS = ["상", "중", "하", "토픽 밖"] as const;
export type OddsTier = (typeof ODDS_TIERS)[number];
export function oddsTier(id: string): OddsTier {
  const r = M.o[id];
  if (r != null) return r < M.odds.top.상 ? "상" : "중";
  return M.p[id] || (M.f[id] ?? 0) > 0 ? "하" : "토픽 밖";
}
export type OddsInfo = { topic: string; rank: number; pct: number; mock12: number; past: number; last: boolean; y1: boolean };
/** 이 문항을 상·중으로 올린 토픽과 그 까닭(순위 밖이면 null) */
export function oddsInfo(id: string): OddsInfo | null {
  const r = M.o[id];
  const t = r != null ? M.odds.topics[r] : undefined;
  if (!t) return null;
  return { topic: t[0], rank: r + 1, pct: t[1] / 10, mock12: t[2], past: t[3], last: !!t[4], y1: !!t[5] };
}
export const oddsWhy = (i: OddsInfo) =>
  [`${i.topic} — 가능성 ${i.rank}위(${i.pct}%)`, i.mock12 ? `최근 1년 모의·파이널 ${i.mock12}문항` : "", i.past ? `기출 ${i.past}문항` : "기출 0", i.last ? "직전 회차 출제" : i.y1 ? "최근 1년 기출" : ""]
    .filter(Boolean)
    .join(" · ");
