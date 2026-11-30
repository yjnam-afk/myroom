/**
 * 손으로 바로잡은 갈래(src/data/topicInnerFix.json)를 다루는 스크립트가 같이 쓰는 것 —
 * check-topic-inner-fix.ts(검사) · apply-inner-review.ts(검수 결과 합치기).
 */
import type { TextbookSubnote } from "@/data/textbookSubnotes";

/** 글자 견주기 — 띄어쓰기·기호를 떼고 본다(교재 칸의 줄바꿈·가운뎃점 차이로 「없는 글자」가 되지 않게) */
export const sq = (x: string) => x.toLowerCase().replace(/[\s·,./()（）[\]\-–~'"‘’“”:;→]/g, "");

/** 「묶음[잎, 잎]」 → [묶음, 잎, 잎]. 괄호 속 쉼표에서는 끊지 않는다 */
export const pieces = (w: string): string[] => {
  const m = w.match(/^([^[\]]+)\[(.+)\]$/);
  if (!m) return [w];
  const out = [m[1].trim()];
  let depth = 0;
  let cur = "";
  for (const ch of m[2]) {
    if (ch === "(" || ch === "（") depth++;
    if (ch === ")" || ch === "）") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
};

/** 서브노트 한 개의 글자 전부(제목·정의·키워드·표·메모·개념 이름) — 잎이 교재 글자인지 볼 때 견줄 바탕 */
export const subnoteText = (s: TextbookSubnote) =>
  sq([s.title, s.definition, ...(s.keywords ?? []), ...s.tables.flatMap((t) => [t.caption, ...t.headers, ...t.rows.flat()]), ...(s.notes ?? []), ...(s.subDefs ?? []).map((x) => x.name), ...(s.defPair ?? []).map((x) => x.name)].join(" "));
