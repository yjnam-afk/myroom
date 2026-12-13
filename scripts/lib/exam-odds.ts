/**
 * 다음 본시험(정보관리)에 토픽이 나올 가능성 — 2026-12-13 "이 기준으로 문제은행 운영해".
 *
 * 「기준」 = `measure-exam-rules.ts` 로 잰 신호: 최근 1년 ITPE 모의·파이널에 몇 번 나왔나 · 대비 파이널 · 기출 누적 횟수 · 직전 회차 · 최근 1년/1~3년 기출 · 교재 중요도.
 * 이 신호들을 로지스틱 회귀 하나로 합친다(120회부터의 정보관리 회차를, 회차마다 그 시험 전 자료로만 만든 조건으로 학습).
 * 토픽 = 교재 토픽 + 서브 토픽. 문항 ↔ 토픽은 `questionIdsForTitle`(토픽 화면 출제 이력과 같은 열쇠).
 *
 * 숫자는 「그 토픽이 한 회차에 한 번이라도 나올 확률」의 추정이다 — 문항이 그대로 나온다는 뜻이 아니다(본시험은 같은 문장을 다시 내지 않는다).
 */
import { SUBNOTES } from "@/data/textbookSubnotes";
import { SUB_TOPICS } from "@/data/subTopics";
import { COURSE_TOPICS } from "@/data/curriculum";
import { questionIdsForTitle } from "@/lib/examHistory";
import { ALL_QUESTIONS, ymOfExt, months, type Q } from "./ns-exams";

type Ev = { mo: number; kind: "기출" | "파이널" | "모의고사" | "NS모의" | ""; track: "k" | "c" | ""; round: number; id: string };
const evOf = (q: Q): Ev | null => {
  const m = /^([kc])(\d+)-/.exec(q.id);
  const ym = q.kind === "NS모의" && q.date ? parseInt(q.date.slice(0, 4)) * 100 + parseInt(q.date.slice(5, 7)) : ymOfExt(q);
  if (!ym) return null;
  return { mo: months(ym), kind: m ? "기출" : ((q.kind as Ev["kind"]) ?? ""), track: (m?.[1] as "k" | "c") ?? "", round: m ? +m[2] : 0, id: q.id };
};
const EV = new Map<string, Ev>();
for (const q of ALL_QUESTIONS) { const e = evOf(q); if (e) EV.set(q.id, e); }

export const TITLES = [...new Set([...SUBNOTES.map((s) => s.title), ...SUB_TOPICS.map((s) => s.name)])];
const PRIO = new Map<string, string>();
for (const list of Object.values(COURSE_TOPICS)) for (const t of list) PRIO.set(t.title, t.priority);
const BOOK = new Set(SUBNOTES.map((s) => s.title));
/** 토픽 → 걸린 문항(날짜를 아는 것만) */
export const BY_TITLE = new Map<string, Ev[]>(TITLES.map((t) => [t, questionIdsForTitle(t).map((id) => EV.get(id)).filter((e): e is Ev => !!e)]));

/** 정보관리 회차 → 달 번호 · 그 회차에 나온 토픽 */
const K_ROUNDS = [...new Set([...EV.values()].filter((e) => e.track === "k").map((e) => e.round))].sort((a, b) => a - b);
const moOfRound = (r: number) => months((2026 - Math.floor((140 - r) / 3)) * 100 + [2, 5, 8][((r % 3) + 3) % 3]);
export const LAST_ROUND = K_ROUNDS[K_ROUNDS.length - 1];

export type Signals = { m12: number; m6: number; fr: number; ns6: number; past: number; last: boolean; y1: boolean; y13: boolean; prio: string; book: boolean };
/** 회차 R(정보관리) 시험 전에 알 수 있던 신호 */
export function signals(title: string, R: number): Signals {
  const mo = moOfRound(R);
  const prev = K_ROUNDS.filter((x) => x < R);
  const lastR = prev[prev.length - 1];
  const s: Signals = { m12: 0, m6: 0, fr: 0, ns6: 0, past: 0, last: false, y1: false, y13: false, prio: PRIO.get(title) ?? "", book: BOOK.has(title) };
  for (const e of BY_TITLE.get(title) ?? []) {
    const fin = e.kind === "파이널", mock = fin || e.kind === "모의고사";
    if (!(e.mo < mo || (fin && e.mo === mo))) continue; // 그 시험 뒤의 문항 · 같은 달 모의고사(앞뒤를 모른다)는 안 본다
    const d = mo - e.mo;
    if (mock && d <= 12) s.m12++;
    if (mock && d <= 6) s.m6++;
    if (fin && d === 0) s.fr++;
    if (e.kind === "NS모의" && d <= 6) s.ns6++;
    if (e.kind === "기출") {
      s.past++;
      if (e.track === "k" && e.round === lastR) s.last = true;
      if (d <= 12) s.y1 = true;
      else if (d <= 36) s.y13 = true;
    }
  }
  return s;
}
export const FEATS = ["바탕", "모의·파이널 12개월 1번+", "2번+", "3번+", "5번+", "모의·파이널 6개월", "대비 파이널", "NS 6개월", "기출 1번+", "기출 3번+", "기출 6번+", "직전 회차", "최근 1년 기출", "1~3년 전 기출", "중요도 상", "중요도 중", "서브 토픽"];
const vec = (s: Signals): number[] => [1, +(s.m12 >= 1), +(s.m12 >= 2), +(s.m12 >= 3), +(s.m12 >= 5), +(s.m6 >= 1), +(s.fr >= 1), +(s.ns6 >= 1), +(s.past >= 1), +(s.past >= 3), +(s.past >= 6), +s.last, +s.y1, +s.y13, +(s.prio === "상"), +(s.prio === "중"), +!s.book];
const hitIn = (title: string, R: number) => (BY_TITLE.get(title) ?? []).some((e) => e.track === "k" && e.round === R);

const sig = (z: number) => 1 / (1 + Math.exp(-z));
function fit(X: number[][], y: number[]): number[] {
  const d = X[0].length, w = Array(d).fill(0);
  w[0] = Math.log(y.reduce((a, b) => a + b, 0) / y.length);
  for (let it = 0; it < 400; it++) {
    const g = Array(d).fill(0);
    for (let i = 0; i < X.length; i++) { const x = X[i]; let z = 0; for (let j = 0; j < d; j++) z += w[j] * x[j]; const e = sig(z) - y[i]; for (let j = 0; j < d; j++) g[j] += e * x[j]; }
    for (let j = 0; j < d; j++) w[j] -= 2.0 * (g[j] / X.length + (j ? 0.0005 * w[j] : 0));
  }
  return w;
}
const samples = (rounds: number[]) => { const X: number[][] = [], y: number[] = []; for (const R of rounds) for (const t of TITLES) { X.push(vec(signals(t, R))); y.push(+hitIn(t, R)); } return { X, y }; };
const score = (w: number[], s: Signals) => sig(vec(s).reduce((a, x, j) => a + x * w[j], 0));

const TRAIN_FROM = 120;
/** 회차 R 을 그 앞 회차들로만 학습해 매긴 순위 */
export function rankFor(R: number): { title: string; p: number; s: Signals }[] {
  const tr = K_ROUNDS.filter((x) => x >= TRAIN_FROM && x < R);
  const { X, y } = samples(tr);
  const w = fit(X, y);
  return TITLES.map((t) => { const s = signals(t, R); return { title: t, p: score(w, s), s }; }).sort((a, b) => b.p - a.p);
}
/** 다음 회차(지금 자료 전부로 학습) */
export function nextOdds() {
  const R = LAST_ROUND + 1;
  const tr = K_ROUNDS.filter((x) => x >= TRAIN_FROM);
  const { X, y } = samples(tr);
  const w = fit(X, y);
  const base = y.reduce((a, b) => a + b, 0) / y.length;
  const topics = TITLES.map((t) => { const s = signals(t, R); return { title: t, p: score(w, s), s }; }).sort((a, b) => b.p - a.p);
  return { round: R, base, w, topics };
}
/** 되짚어 보기 — 회차마다 앞 회차로만 학습한 순위의 위 N개가 실제로 얼마나 나왔나 */
export function backtest(from: number, Ns = [30, 50, 100, 200]) {
  const idsOf = new Map<string, Set<string>>();
  const out: { R: number; topicsHit: number; q: number; qWithTopic: number; rows: Record<string, { topic: number; q: number }[]> }[] = [];
  for (const R of K_ROUNDS.filter((x) => x >= from)) {
    const hitT = TITLES.filter((t) => hitIn(t, R));
    const qT = new Map<string, Set<string>>(); // 그 회차 문항 → 토픽
    for (const t of hitT) for (const e of BY_TITLE.get(t)!) if (e.track === "k" && e.round === R) (qT.get(e.id) ?? qT.set(e.id, new Set()).get(e.id)!).add(t);
    const nQ = [...EV.values()].filter((e) => e.track === "k" && e.round === R).length;
    const orders: Record<string, string[]> = {
      모형: rankFor(R).map((x) => x.title),
      "모의·파이널 12개월 횟수만": TITLES.map((t) => ({ t, s: signals(t, R) })).sort((a, b) => b.s.m12 - a.s.m12 || b.s.past - a.s.past).map((x) => x.t),
      "기출 누적 횟수만": TITLES.map((t) => ({ t, s: signals(t, R) })).sort((a, b) => b.s.past - a.s.past).map((x) => x.t),
      "교재 중요도 → 기출 횟수": TITLES.map((t) => ({ t, s: signals(t, R) })).sort((a, b) => ({ 상: 0, 중: 1, 하: 2 } as any)[a.s.prio || "하"] - ({ 상: 0, 중: 1, 하: 2 } as any)[b.s.prio || "하"] || b.s.past - a.s.past).map((x) => x.t),
    };
    const rows: Record<string, { topic: number; q: number }[]> = {};
    for (const [k, order] of Object.entries(orders)) rows[k] = Ns.map((n) => { const top = new Set(order.slice(0, n)); return { topic: hitT.filter((t) => top.has(t)).length, q: [...qT.values()].filter((ts) => [...ts].some((t) => top.has(t))).length }; });
    out.push({ R, topicsHit: hitT.length, q: nQ, qWithTopic: qT.size, rows });
  }
  void idsOf;
  return { Ns, out };
}
