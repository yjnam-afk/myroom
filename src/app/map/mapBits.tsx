"use client";

/**
 * 토픽 지도 화면(MapView)의 색·이름 줄이기·가지 긋기 — 화면 상태와 상관없는 조각을 떼어 둔 곳이다.
 * 칩 색(중요도 · 출제 빈도), 영역·분류로 묶기, 가지 선(Twigs).
 */
import type { ReactNode } from "react";
import type { InnerNode, MapTopic, TopicStat } from "./mapData";

/* ─────────────── 지도 뷰 ─────────────── */
// 칩 색 — 중요도는 교재 CONTENTS 별 색(★★★ 빨강 · ★★ 파랑 · ★ 검정)을 따른다.
/** 교재 밖 토픽 칩 — 기출·모의고사에 나오지만 교재에 쪽이 없는 주제. 교재 토픽보다 작고 점선이다 */
export const EXAM_CHIP = "border-amber-400 bg-amber-50/60 text-amber-950";
export const PRI_CHIP: Record<string, string> = {
  상: "border-rose-300 bg-rose-50 text-rose-900",
  중: "border-sky-300 bg-sky-50 text-sky-900",
  하: "border-slate-200 bg-white text-slate-700",
};
// 출제 빈도는 기술사 기출 횟수로 칠한다 — NS·모의고사까지 더하면 네트워크 토픽이 거의 다 「뜨거움」이라
// 색이 변별력을 잃었다.
export const HEAT_STEPS: { min: number; cls: string; label: string }[] = [
  { min: 7, cls: "border-red-500 bg-red-500 text-white", label: "기출 7회 이상" },
  { min: 4, cls: "border-orange-400 bg-orange-300 text-orange-950", label: "4~6회" },
  { min: 2, cls: "border-amber-300 bg-amber-200 text-amber-950", label: "2~3회" },
  { min: 1, cls: "border-amber-200 bg-amber-50 text-amber-900", label: "1회" },
  { min: 0, cls: "border-slate-200 bg-white text-slate-500", label: "기출 없음" },
];
/** 출제 횟수 — 기술사 기출 + NS 주간 모의고사 + ITPE 모의·파이널 */
export const hits = (s?: TopicStat) => (s ? s.past + s.ns + s.mock : 0);
export const heatCls = (n: number) => HEAT_STEPS.find((h) => n >= h.min)!.cls;
/** 칩에 쓰는 짧은 이름 — 괄호 속 원어를 뗀다 */
export const short = (t: string) => {
  const b = t.replace(/\s*[(（][^)）]*[)）]/g, "").trim();
  // 괄호 밖이 「데이터」처럼 짧으면 괄호가 본뜻이다 — 「데이터(웨어하우스, 레이크, 패브릭, 메시)」
  return b.length < 4 && /[(（][^)）]*,/.test(t) ? t : b || t;
};


// ── 지도: 접고 펴는 가지 구조도 ─────────────────────────────────────
// 2026-10-11 "마인드맵으로 하니까 UX 별로다" — 가운데에서 좌우로 뻗는 SVG 마인드맵은 화면이 세로로
// 길어지고(인공지능 119토픽) 잎 글자가 작아 읽기 어려웠고, 고른 토픽 상세가 지도를 가렸다.
// 이제 왼쪽에서 오른쪽으로 뻗는 구조도(과목 → 영역 → 토픽 묶음)로 그리고 가지를 접고 편다.
// 토픽은 영역 옆에 칩으로 모아 한 줄에 여럿 보이게 하고, 고른 토픽 상세는 오른쪽(모바일은 아래) 칸에 둔다.
export const BRANCH = ["#e11d48", "#2563eb", "#059669", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#ea580c", "#4f46e5", "#0d9488", "#b45309", "#9333ea", "#475569", "#be123c"];

/** 갈래를 접었을 때 — 갈래 속 서브 토픽만 한 줄로 */
export const flatSubs = (nodes: InnerNode[]): InnerNode[] =>
  nodes.flatMap((n) => [...(n.sub ? [{ ...n, kids: [] }] : []), ...flatSubs(n.kids)]);

export type Area = { name: string; items: MapTopic[] };
/** 종속 관계 표시 — 하위 토픽 칩 앞에 붙는다 */
export const REL_MARK: Record<string, string> = { 종류: "⊂", "구성·기법": "◇", "문제·해결": "⚠", "확장·발전": "↗" };
export const areasOf = (items: MapTopic[]): Area[] => {
  const out: Area[] = [];
  for (const t of items) {
    const last = out[out.length - 1];
    if (last && last.name === t.area) last.items.push(t);
    else out.push({ name: t.area, items: [t] });
  }
  return out;
};

/** 영역 안 분류 — 같은 분류가 이어진 토픽끼리 한 줄로 */
export const groupsIn = (items: MapTopic[]): { name: string; items: MapTopic[] }[] => {
  const out: { name: string; items: MapTopic[] }[] = [];
  for (const t of items) {
    const last = out[out.length - 1];
    if (last && last.name === t.group) last.items.push(t);
    else out.push({ name: t.group, items: [t] });
  }
  return out;
};

/** 가지 묶음 — 왼쪽 세로줄에서 자식마다 가로줄을 뻗는다 */
export function Twigs({ color, children, atTop }: { color: string; children: ReactNode[]; atTop?: boolean }) {
  // 검색으로 걸러진 가지(null)는 줄도 긋지 않는다
  const kids = children.filter(Boolean);
  const n = kids.length;
  // atTop — 가지가 위에 이름, 아래에 긴 칸인 경우(과목 지도의 영역) 가로줄을 이름 높이(위 0.95rem)에 잇는다
  const y = atTop ? "0.95rem" : "50%";
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {kids.map((c, i) => (
        <div key={i} className="relative min-w-0 py-1 pl-5">
          <span className="absolute left-0 h-0.5 w-5" style={{ background: color, top: atTop ? `calc(${y} + 0.25rem)` : y }} />
          {n > 1 && (
            <span
              className="absolute left-0 w-0.5"
              style={{
                background: color,
                top: i === 0 ? (atTop ? `calc(${y} + 0.25rem)` : y) : 0,
                bottom: i === n - 1 ? (atTop ? undefined : "50%") : 0,
                height: i === n - 1 && atTop ? `calc(${y} + 0.25rem)` : undefined,
              }}
            />
          )}
          {c}
        </div>
      ))}
    </div>
  );
}
