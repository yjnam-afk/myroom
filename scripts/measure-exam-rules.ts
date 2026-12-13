/**
 * 기술사 본시험(기출) 출제 경향 재기 — 2026-12-13 "니가 생각하기엔 시험에 나오는 토픽 규칙이 있다 생각해? / NS 말고 기술사".
 *
 *   npx tsx scripts/measure-exam-rules.ts [시작 회차=120]
 *
 * 회차마다 「그 시험 전에 알 수 있던 것」만으로 조건을 만들고, 조건을 만족한 교재 토픽·서브 토픽이 그 회차에 실제로 나온 비율을 센다(정보관리 · 컴시응 따로).
 * 토픽 = 지금 교재 토픽·서브 토픽(문항 문구에 제목·별칭이 걸리는 것). 교재가 기출을 보고 만들어진 것이라 옛 회차의 바탕 확률은 실제보다 높게 나온다 — 조건끼리의 배수를 본다.
 */
import { titlesMatching } from "@/lib/examHistory";
import { questionCore } from "@/lib/questionText";
import { SUBNOTES } from "@/data/textbookSubnotes";
import { planInfo } from "@/lib/studyPlan";
const planInfoOf = (t: string) => planInfo(t)?.priority ?? "";
import { ALL_QUESTIONS as all, TITLE_GROUP, ymOfExt, months, type Q } from "./lib/ns-exams";

const FROM = parseInt(process.argv[2] ?? "120", 10);
const TITLES = [...TITLE_GROUP.keys()];
const BOOK = new Set(SUBNOTES.map((s) => s.title));
const ymOf = (q: Q) => (q.kind === "NS모의" && q.date ? parseInt(q.date.slice(0, 4)) * 100 + parseInt(q.date.slice(5, 7)) : ymOfExt(q));
type Row = { q: Q; ym: number; mo: number; topics: string[]; core: string; track: "k" | "c" | ""; round: number; kind: string };
const rows: Row[] = [];
for (const q of all) {
  if (typeof q.text !== "string") continue;
  const ym = ymOf(q);
  if (!ym) continue;
  const m = /^([kc])(\d+)-/.exec(q.id);
  rows.push({ q, ym, mo: months(ym), topics: titlesMatching(q.text, TITLES), core: questionCore(q.text), track: (m?.[1] as "k" | "c") ?? "", round: m ? +m[2] : 0, kind: m ? "기출" : q.kind ?? "" });
}
const past = rows.filter((r) => r.kind === "기출");
const roundsOf = (t: "k" | "c") => [...new Set(past.filter((r) => r.track === t).map((r) => r.round))].sort((a, b) => a - b);
const pct = (a: number, b: number) => (b ? ((a / b) * 100).toFixed(1) + "%" : "-");
const avg = (xs: number[]) => (xs.length ? (xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(1) : "-");

for (const track of ["k", "c"] as const) {
  const name = track === "k" ? "정보관리" : "컴시응";
  const rounds = roundsOf(track).filter((r) => r >= FROM);
  console.log(`\n══ ${name} ${rounds[0]}~${rounds[rounds.length - 1]}회 (${rounds.length}회차)`);
  // ① 문항이 어디에 걸리나 · 같은 문장
  const perRound: Record<string, number[]> = {};
  const push = (k: string, v: number) => (perRound[k] ??= []).push(v);
  // ② 토픽 조건별 적중
  const feat: Record<string, [number, number]> = {};
  const add = (k: string, on: boolean, hit: boolean) => { if (!on) return; const f = (feat[k] ??= [0, 0]); f[1]++; if (hit) f[0]++; };
  // ③ 문항 쪽: 그 회차 문항(토픽 걸린 것) 가운데 조건 토픽에 걸린 문항 수
  const cover: Record<string, number[]> = {};
  const cov = (k: string, v: number) => (cover[k] ??= []).push(v);
  for (const R of rounds) {
    const qs = past.filter((r) => r.track === track && r.round === R);
    const ym = qs[0].ym, mo = qs[0].mo;
    const before = rows.filter((r) => r.mo < mo || (r.kind === "파이널" && r.mo === mo)); // 같은 달 파이널 = 그 회차 대비 FR
    const pastB = before.filter((r) => r.kind === "기출");
    const prevSame = roundsOf(track).filter((x) => x < R);
    const lastRound = prevSame[prevSame.length - 1];
    const setOf = (rs: Row[]) => new Set(rs.flatMap((r) => r.topics));
    const S = {
      직전회: setOf(pastB.filter((r) => r.track === track && r.round === lastRound)),
      직전회_다른종목: setOf(pastB.filter((r) => r.track !== track && mo - r.mo <= 4)),
      기출1년: setOf(pastB.filter((r) => mo - r.mo <= 12)),
      기출1_3년: setOf(pastB.filter((r) => mo - r.mo > 12 && mo - r.mo <= 36)),
      기출3_6년: setOf(pastB.filter((r) => mo - r.mo > 36 && mo - r.mo <= 72)),
      기출전체: setOf(pastB),
      대비FR: setOf(before.filter((r) => r.kind === "파이널" && r.mo === mo)),
      모의파이널6: setOf(before.filter((r) => (r.kind === "파이널" || r.kind === "모의고사") && mo - r.mo <= 6)),
      모의파이널12: setOf(before.filter((r) => (r.kind === "파이널" || r.kind === "모의고사") && mo - r.mo <= 12)),
      모의파이널12_24: setOf(before.filter((r) => (r.kind === "파이널" || r.kind === "모의고사") && mo - r.mo > 12 && mo - r.mo <= 24)),
      NS6: setOf(before.filter((r) => r.kind === "NS모의" && mo - r.mo <= 6)),
    };
    const cnt12 = new Map<string, number>();
    for (const r of before) if ((r.kind === "파이널" || r.kind === "모의고사") && mo - r.mo <= 12) for (const t of new Set(r.topics)) cnt12.set(t, (cnt12.get(t) ?? 0) + 1);
    const pastCnt = new Map<string, number>();
    for (const r of pastB) for (const t of new Set(r.topics)) pastCnt.set(t, (pastCnt.get(t) ?? 0) + 1);
    const hasMock = before.some((r) => r.kind === "파이널" && r.mo === mo);
    const hit = setOf(qs);
    // ①
    push("문항", qs.length);
    push("교재 토픽에 걸림", qs.filter((r) => r.topics.some((t) => BOOK.has(t))).length);
    push("서브 토픽에만", qs.filter((r) => r.topics.length && !r.topics.some((t) => BOOK.has(t))).length);
    push("어느 토픽에도 안 걸림", qs.filter((r) => !r.topics.length).length);
    const cores = (rs: Row[]) => new Set(rs.map((r) => r.core).filter(Boolean));
    const cPast = cores(pastB), cFR = cores(before.filter((r) => r.kind === "파이널" && r.mo === mo)), cMock = cores(before.filter((r) => (r.kind === "파이널" || r.kind === "모의고사") && mo - r.mo <= 12)), cNS = cores(before.filter((r) => r.kind === "NS모의" && mo - r.mo <= 6));
    push("같은 문장: 예전 기출", qs.filter((r) => cPast.has(r.core)).length);
    if (hasMock) {
      push("같은 문장: 대비 FR", qs.filter((r) => cFR.has(r.core)).length);
      push("같은 문장: 모의·파이널 12개월", qs.filter((r) => cMock.has(r.core)).length);
      push("같은 문장: NS 6개월", qs.filter((r) => cNS.has(r.core)).length);
    }
    // ③ 문항 쪽
    const withT = qs.filter((r) => r.topics.length);
    const c = (s: Set<string>) => withT.filter((r) => r.topics.some((t) => s.has(t))).length;
    cov("토픽 걸린 문항", withT.length);
    cov("그중 예전 기출에 나온 토픽", c(S.기출전체));
    cov("그중 최근 1년 기출 토픽", c(S.기출1년));
    cov("그중 처음 나온 토픽(기출 0회)", withT.filter((r) => !r.topics.some((t) => S.기출전체.has(t))).length);
    if (hasMock) {
      cov("그중 대비 FR 토픽", c(S.대비FR));
      cov("  (대비 FR 토픽 수)", S.대비FR.size);
      cov("그중 모의·파이널 12개월 토픽", c(S.모의파이널12));
      cov("  (모의·파이널 12개월 토픽 수)", S.모의파이널12.size);
      cov("그중 NS 6개월 토픽", c(S.NS6));
      cov("  (NS 6개월 토픽 수)", S.NS6.size);
    }
    // ②
    for (const t of TITLES) {
      const h = hit.has(t);
      add("전체(바탕)", true, h);
      const pr = BOOK.has(t) ? planInfoOf(t) : "";
      add("교재 중요도 상", pr === "상", h);
      add("교재 중요도 중", pr === "중", h);
      add("교재 중요도 하", pr === "하", h);
      add("직전 회차(같은 종목)에 나옴", S.직전회.has(t), h);
      add("직전 넉 달 다른 종목에 나옴", S.직전회_다른종목.has(t), h);
      add("최근 1년 기출에 나옴", S.기출1년.has(t), h);
      add("1~3년 전 기출에만(최근 1년엔 없음)", S.기출1_3년.has(t) && !S.기출1년.has(t), h);
      add("3~6년 전 기출이 마지막", S.기출3_6년.has(t) && !S.기출1년.has(t) && !S.기출1_3년.has(t), h);
      add("6년 넘게 안 나옴(예전엔 나옴)", S.기출전체.has(t) && !S.기출1년.has(t) && !S.기출1_3년.has(t) && !S.기출3_6년.has(t), h);
      add("기출에 한 번도 안 나옴", !S.기출전체.has(t), h);
      const pc = pastCnt.get(t) ?? 0;
      add("기출 누적 1~2회", pc >= 1 && pc <= 2, h);
      add("기출 누적 3~5회", pc >= 3 && pc <= 5, h);
      add("기출 누적 6회 이상", pc >= 6, h);
      if (hasMock) {
        add("[모의 있는 회차] 전체(바탕)", true, h);
        add("대비 FR 에 나옴", S.대비FR.has(t), h);
        add("대비 FR 에 없음", !S.대비FR.has(t), h);
        add("모의·파이널 6개월에 나옴", S.모의파이널6.has(t), h);
        add("모의·파이널 12개월에 나옴", S.모의파이널12.has(t), h);
        add("모의·파이널 12개월 3번 이상", (cnt12.get(t) ?? 0) >= 3, h);
        add("모의·파이널 12개월에 없음", !S.모의파이널12.has(t), h);
        add("모의·파이널 12~24개월에만", S.모의파이널12_24.has(t) && !S.모의파이널12.has(t), h);
        add("NS 6개월에 나옴", S.NS6.has(t), h);
        add("모의·파이널 12개월 O + 기출 0회(신기술)", S.모의파이널12.has(t) && !S.기출전체.has(t), h);
        add("모의·파이널 12개월 O + 최근 1년 기출 O", S.모의파이널12.has(t) && S.기출1년.has(t), h);
        add("모의·파이널 12개월 O + 최근 3년 기출 X(예전엔 O)", S.모의파이널12.has(t) && S.기출전체.has(t) && !S.기출1년.has(t) && !S.기출1_3년.has(t), h);
        add("모의·파이널 12개월 X + 기출 0회", !S.모의파이널12.has(t) && !S.기출전체.has(t), h);
        add("중요도 상 + 모의·파이널 12개월 O", BOOK.has(t) && planInfoOf(t) === "상" && S.모의파이널12.has(t), h);
      }
    }
  }
  console.log("— 한 회차 문항(평균)");
  for (const [k, v] of Object.entries(perRound)) console.log(`  ${k}: ${avg(v)}${v.length !== rounds.length ? ` (모의·파이널 자료가 있는 ${v.length}회차)` : ""}`);
  console.log("— 토픽이 걸린 문항 가운데(회차 평균)");
  for (const [k, v] of Object.entries(cover)) console.log(`  ${k}: ${avg(v)}`);
  console.log("— 조건을 만족한 토픽이 그 회차에 나온 비율 (나온 수 / 조건 토픽·회차 수)");
  for (const [k, [a, b]] of Object.entries(feat)) console.log(`  ${k}: ${pct(a, b)}  (${a}/${b})`);
  // ④ 과목 몫
  const cats = new Map<string, number[]>();
  for (const R of rounds) {
    const qs = past.filter((r) => r.track === track && r.round === R);
    const c = new Map<string, number>();
    for (const r of qs) c.set(r.q.category || "(없음)", (c.get(r.q.category || "(없음)") ?? 0) + 1);
    for (const k of new Set([...cats.keys(), ...c.keys()])) { if (!cats.has(k)) cats.set(k, Array(rounds.indexOf(R)).fill(0)); cats.get(k)!.push(c.get(k) ?? 0); }
  }
  console.log("— 과목별 문항 수(회차 평균 · 최소~최대)");
  for (const [k, v] of [...cats.entries()].sort((a, b) => b[1].reduce((s, x) => s + x, 0) - a[1].reduce((s, x) => s + x, 0))) console.log(`  ${k}: ${avg(v)} (${Math.min(...v)}~${Math.max(...v)})`);
}
