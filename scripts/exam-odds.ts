/**
 * 다음 본시험 출제 가능성 — 되짚어 보기와 다음 회차 순위.
 *   npx tsx scripts/exam-odds.ts            # 132회부터 되짚어 보기 + 다음 회차 위 60개
 *   npx tsx scripts/exam-odds.ts 126 100    # 시작 회차 · 보여 줄 토픽 수
 */
import { backtest, nextOdds, FEATS } from "./lib/exam-odds";

const from = parseInt(process.argv[2] ?? "132", 10), show = parseInt(process.argv[3] ?? "60", 10);
const bt = backtest(from);
const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
console.log(`되짚어 보기 — 정보관리 ${from}~${bt.out[bt.out.length - 1].R}회(${bt.out.length}회차), 회차마다 앞 회차로만 학습`);
console.log(`회차 평균: 문항 ${avg(bt.out.map((o) => o.q))} · 토픽 걸린 문항 ${avg(bt.out.map((o) => o.qWithTopic))} · 나온 토픽 ${avg(bt.out.map((o) => o.topicsHit))}`);
for (const k of Object.keys(bt.out[0].rows)) {
  console.log(`  [${k}] ` + bt.Ns.map((n, i) => `위 ${n}개 → 토픽 ${avg(bt.out.map((o) => o.rows[k][i].topic))} · 문항 ${avg(bt.out.map((o) => o.rows[k][i].q))}`).join(" | "));
}
console.log("  회차별(모형): " + bt.out.map((o) => `${o.R}회 ${o.rows["모형"].map((r) => r.q).join("/")}`).join("  "));
const nx = nextOdds();
console.log(`\n${nx.round}회 — 바탕 확률 ${(nx.base * 100).toFixed(1)}%`);
console.log("가중치: " + FEATS.map((f, i) => `${f} ${nx.w[i].toFixed(2)}`).join(" · "));
const dist = [0.15, 0.1, 0.08, 0.06, 0.05, 0.04, 0.03, 0.02].map((c) => `≥${c * 100}%: ${nx.topics.filter((t) => t.p >= c).length}`);
console.log("분포: " + dist.join(" · ") + ` · 합 ${nx.topics.reduce((a, t) => a + t.p, 0).toFixed(1)}`);
for (const t of nx.topics.slice(0, show)) console.log(`  ${(t.p * 100).toFixed(1)}%  ${t.title}  (모의·파이널 12개월 ${t.s.m12} · 기출 ${t.s.past}${t.s.last ? " · 직전 회차" : ""}${t.s.y1 ? " · 최근 1년" : ""} · ${t.s.prio || "서브"})`);
