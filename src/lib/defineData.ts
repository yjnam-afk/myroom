import "server-only";
import { SUBNOTES } from "@/data/textbookSubnotes";
import { treePlaces } from "@/data/topicTree";
import { planInfo } from "@/lib/studyPlan";
import { ODDS } from "@/lib/questionMeta";

/**
 * 정의 쓰기 — 과목마다 하루 10개(2026-12-13 "정의 쓰기도 매일 10개 도메인별로").
 *
 * 글자는 전부 교재 서브노트 그대로다(지어내지 않는다): 답안지용 정의(defShort — 27~30칸) · 교재 정의 원문(강조어는 **굵게**) ·
 * 특징 3개 · 키워드. 두 개념 토픽(defPair)은 개념마다, 하위 개념(subDefs)이 있으면 그것도 쓴다.
 * 차례 = 교재 중요도 상 → 중 → 하, 같은 중요도 안에서는 토픽 지도 차례(이어진 토픽이 붙어 나온다). 화면이 10개씩 끊어 쓴다.
 */
export type DefPart = { name: string; def: string; lead?: string; features?: string[] };
export type DefItem = {
  title: string;
  prio: "상" | "중" | "하" | "";
  lead?: string;
  /** 답안지용 정의(27~30칸). 두 개념 토픽은 비어 있고 pairs 를 쓴다 */
  def: string;
  /** 교재 정의 원문 — 강조어는 **…** */
  full: string;
  features: string[];
  /** 대등한 두(세) 개념 — 개념마다 정의·특징 */
  pairs?: DefPart[];
  /** 하위 개념 정의 */
  subs?: DefPart[];
  keywords: string[];
  /** 다음 본시험 출제 가능성 순위(위 200개 토픽에 들 때만) */
  odds?: { round: number; tier: "상" | "중"; rank: number };
};

const RANK = { 상: 0, 중: 1, 하: 2, "": 3 } as const;
const oddsRank = new Map(ODDS.topics.map((t, i) => [t[0], i]));
const strip = (s: string) => s.replace(/\*\*/g, "");

const cache = new Map<string, DefItem[]>();
export function defineItems(code: string): DefItem[] {
  const hit = cache.get(code);
  if (hit) return hit;
  const place = treePlaces(code);
  const rows = SUBNOTES.filter((s) => s.course === code).map((s, at) => {
    const p = planInfo(s.title, s.topicId)?.priority;
    const prio: DefItem["prio"] = p === "상" || p === "중" || p === "하" ? p : "";
    const r = oddsRank.get(s.title);
    const item: DefItem = {
      title: s.title,
      prio,
      lead: s.lead,
      def: s.defPair?.length ? "" : s.defShort || strip(s.definition),
      full: s.definition,
      features: s.features ?? [],
      pairs: s.defPair?.map((d) => ({ name: d.name, def: d.def, lead: d.lead, features: d.features })),
      subs: s.subDefs?.map((d) => ({ name: d.name, def: d.def, lead: d.lead, features: d.features })),
      keywords: s.keywords ?? [],
      odds: r != null ? { round: ODDS.round, tier: r < ODDS.top.상 ? "상" : "중", rank: r + 1 } : undefined,
    };
    return { item, order: place.get(s.title)?.i ?? 100000 + at };
  });
  rows.sort((a, b) => RANK[a.item.prio] - RANK[b.item.prio] || a.order - b.order);
  const out = rows.map((r) => r.item);
  cache.set(code, out);
  return out;
}
