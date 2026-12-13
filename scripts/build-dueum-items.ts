/**
 * 두음 나열 — 지도 「두음 모음」에서 두음마다 그 두음이 줄인 항목을 붙인다(2026-12-06 "가신간디 두음만 있고 나열이 없네").
 * 두음이 달린 교재 표의 이름 칸(글자가 더 잘 맞는 열이 있으면 그 열) · 키워드에 붙은 두음은 그 앞뒤 키워드. 결과: src/data/dueumItems.json
 * 실행: npx tsx scripts/build-dueum-items.ts (topicFlow.json · topicDueum.json 의 두음을 찾는다)
 */
import fs from "fs";
import { SUBNOTES } from "@/data/textbookSubnotes";
import { readTable, cellName } from "@/lib/tableNames";
const flow = JSON.parse(fs.readFileSync("src/data/topicFlow.json", "utf8"));
const td = JSON.parse(fs.readFileSync("src/data/topicDueum.json", "utf8")) as Record<string, string[]>;
const sq = (s: string) => s.replace(/[\s\[\]()]/g, "");
const clean = (k: string) => k.replace(/\*\*/g, "").replace(/^\[[^\]]+\]\s*/, "").replace(/\s*\([가-힣A-Za-z0-9 ]{2,12}\)\s*$/, "").replace(/\s*\n\s*/g, " ").trim();
type Hit = { items: string[]; from: string; where: string; loose?: boolean };
/** 두음 글자를 항목들에 차례로 맞춰 본 점수(0~1) — 글자 i 가 항목 j 안에 있으면 맞음 */
const sylls = (d: string) => Array.from(d.replace(/[^가-힣A-Za-z0-9]/g, ""));
function score(d: string, items: string[]): number {
  const ss = sylls(d);
  let j = 0, hit = 0;
  for (const c of ss) {
    let k = j;
    while (k < items.length && !items[k].toLowerCase().includes(c.toLowerCase())) k++;
    if (k < items.length) { hit++; j = k + 1; }
  }
  const lenPen = Math.abs(items.length - ss.length) / Math.max(ss.length, 1);
  return hit / ss.length - lenPen * 0.2;
}
/** 표 이름 칸(cands[0])을 먼저 — 영문 이름(Mirror·Hot …)은 한글 두음과 글자로 못 맞춰 보니, 다른 열이 훨씬 잘 맞을 때만 바꾼다 */
function bestList(d: string, cands: string[][]): { items: string[]; sc: number; alt?: boolean } {
  const base = { items: cands[0] ?? [], sc: score(d, cands[0] ?? []) };
  let best: { items: string[]; sc: number; alt?: boolean } = base;
  for (const c of cands.slice(1)) { if (!c.length || c.length > 14) continue; const sc = score(d, c); if (sc >= 0.75 && sc > best.sc + 0.3) best = { items: c, sc, alt: true }; }
  return best;
}
const found = new Map<string, Hit>();
for (const s of SUBNOTES) {
  // 표 이름에 붙은 두음 → 그 표의 이름 칸
  for (const t of s.tables) {
    for (const m of (t.caption || "").matchAll(/\[([^\]]{2,24})\]|\(([가-힣A-Za-z0-9 ]{3,12})\)\s*$/g)) {
      const d = sq(m[1] ?? m[2]);
      if (found.has(d)) continue;
      const r = readTable(t, s.title);
      let items: string[] = [];
      if (r.kind === "compare") items = r.names;
      else if (r.kind === "names") items = r.items.map((x) => x.name);
      else {
        const g = new Map<string, string[]>();
        for (const it of r.items) g.set(it.group ?? "", [...(g.get(it.group ?? "") ?? []), it.name]);
        // 이름 칸이 수식뿐이면(「D(G(z)) = 1」) 묶음 이름만 — GAN 생성방법 [가신간디] = 생성자 · 판별자 · 학습 데이터 · Loss Function
        const formula = (x: string) => /=|[_^]/.test(x);
        items = [...g].map(([k, v]) => {
          const vv = v.filter((x) => !formula(x));
          if (k && !vv.length) return k;
          return k && vv.length > 1 ? `${k}: ${vv.join(" · ")}` : k && vv[0] !== k ? `${k} · ${vv[0]}` : vv[0];
        });
      }
      items = items.map(cellName).filter(Boolean);
      // 1열이 차례 번호뿐인 표(「1) 2) 3)」) — 행마다 설명 칸 한 줄이 한 항목
      if (t.rows.length >= 2 && t.rows.every((r) => /^\(?\d{1,2}[.)]?\)?$|^[①-⑳]$/.test((r[0] || "").trim())))
        items = t.rows.map((r) => r.slice(1).join(" ").replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
      // 다른 후보 — 열마다 칸 글자(줄마다), 묶음 이름만
      const cands: string[][] = [items];
      for (let c = 0; c < t.headers.length; c++) cands.push(t.rows.flatMap((r) => (r[c] || "").split("\n").map(cellName)).filter(Boolean));
      if (r.kind === "grouped") cands.push([...new Set(r.items.map((x) => x.group ?? "").filter(Boolean))]);
      const b = bestList(d, cands);
      if (b.alt) console.log("ALT", d, "→", b.items.join(" | "), "(이름칸:", items.join(" | ").slice(0, 80), ")");
      const its = b.items.length ? b.items : cands.find((c) => c.length && c.length <= 14) ?? [];
      if (its.length) found.set(d, { items: its, from: s.title, where: cellName(t.caption) });
    }
  }
  // 키워드에 붙은 두음 → 앞뒤 키워드 묶음
  const ks = s.keywords ?? [];
  ks.forEach((k, i) => {
    for (const m of k.matchAll(/\[([^\]]{2,24})\]|\(([가-힣]{3,12})\)\s*$/g)) {
      const raw = m[1] ?? m[2];
      const d = sq(raw);
      if (found.has(d)) continue;
      const n = Array.from(d.replace(/[^가-힣A-Za-z0-9]/g, "")).length;
      const win = m[1] && k.trim().startsWith("[") ? ks.slice(i, i + n) : ks.slice(Math.max(0, i - n + 1), i + 1);
      const items = win.map(clean).filter(Boolean);
      found.set(d, { items, from: s.title, where: "키워드" });
    }
  });
}
// 필요한 두음 — 플로우(PDF 과목 AI·ST·DB·MG 포함) + 교재 두음 모음
const need = new Set<string>();
for (const c of Object.values(flow) as any[]) for (const a of Object.values(c.areas) as any[]) for (const x of a.dueum) need.add(sq(x.match(/^\[([^\]]+)\]/)![1]));
for (const v of Object.values(td)) for (const x of v) need.add(sq(x.match(/^\[([^\]]+)\]/)![1]));
// 교재와 표기가 다른 두음(PDF 쪽 표기) · 교재 표 이름에 두음이 안 적힌 것
const ALIAS: Record<string, string> = { "양탄리피": "양탄리프", "입포인인피디마인피출리소": "입포인언피디마인피출리소" };
for (const [a, b] of Object.entries(ALIAS)) if (found.has(b)) found.set(a, found.get(b)!);
found.set("실엘", { items: ["실루엣 계수", "Elbow Method"], from: "K-평균 알고리즘", where: "성능평가 방법 (실엘)" });
// 2026-12-13 DB·경영전략 플로우 PDF 의 두음 — 교재와 표기·묶음이 다른 것(나열은 교재 글자)
for (const [a, b] of Object.entries({ "테컬관병분추중계이중": "테칼관병분추중계이중" })) if (found.has(b)) found.set(a, found.get(b)!);
found.set("논물외개내", { items: ["논리적 독립성", "물리적 독립성", "외부 스키마", "개념 스키마", "내부 스키마"], from: "ANSI/SPARC 모델(3-단계 데이터베이스 구조) / 데이터 독립성", where: "3단계 구조 [논물 외개내] · 데이터 독립성 표" });
found.set("부모·균미", { items: ["부채꼴 함정(Fan Trap) — A-B간 관계 모호", "균열 함정(Chasm Trap) — 지도교수 미할당 학생 학과 불명"], from: "연결함정(Connection Trap)", where: "부채꼴 함정 [부모] · 균열 함정 [균미]" });
found.set("경할기", { items: ["데이터 경제적 수명", "할인율", "데이터 기여도"], from: "데이터 가치 평가", where: "금액 및 등급 산출의 핵심변수 [경할기]" });
found.set("조정파가", { items: ["조직과 사람(Organizations & People)", "정보 및 기술(Information & Technology)", "파트너 및 공급업체(Partners & Suppliers)", "가치 흐름과 프로세스(Value streams & Processes)"], from: "ITIL(IT Infrastructure Library) 4.0", where: "구성요소 [지거서지실 조정파가]" });
found.set("분재시운", { items: ["업무영향분석", "재해복구 전략 수립", "시스템구축 및 복구계획수립", "운영 및 모의훈련"], from: "DRS (Disaster Recovery System)", where: "복구절차 [분재시운]" });
found.set("재고내학", { items: ["재무 관점", "고객 관점", "내부 프로세스", "학습과 성장"], from: "BSC (Balanced Scorecard), IT-BSC (IT-Balanced Scorecard)", where: "BSC & IT-BSC [재고내학 기사운미]" });
found.set("기사운미", { items: ["기업 공헌도", "사용자 관점", "운영 프로세스", "미래지향"], from: "BSC (Balanced Scorecard), IT-BSC (IT-Balanced Scorecard)", where: "BSC & IT-BSC [재고내학 기사운미]" });
found.set("신위보", { items: ["신뢰성", "위험", "보안 관리"], from: "AI TRiSM(AI Trust, Risk and Security Management)", where: "개념도 메모" });
const out: Record<string, Hit> = {};
const miss: string[] = [];
for (const d of need) { const h = found.get(d); if (h) out[d] = h; else miss.push(d); }
fs.writeFileSync("src/data/dueumItems.json", "{\n" + Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n");
console.log("need", need.size, "found", Object.keys(out).length, "miss", miss.join(" "));
for (const [k, v] of Object.entries(out)) if (v.loose) console.log("LOOSE", k, "→", v.items.join(" | ").slice(0, 160), " ⟵", v.from.slice(0, 20), "/", v.where);
console.log("loose", Object.values(out).filter((v) => v.loose).length);
