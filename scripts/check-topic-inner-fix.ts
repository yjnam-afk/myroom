/**
 * 손으로 바로잡은 지도 갈래(src/data/topicInnerFix.json)를 검사한다 — 빌드 전에 돌린다.
 *   npx tsx scripts/check-topic-inner-fix.ts
 *
 * { 토픽 제목: { 교재 표 이름(caption 그대로) 또는 "키워드": [잎, "묶음[잎, 잎]" …] | null } }
 * - 토픽 제목은 교재 서브노트 제목, 표 이름은 그 서브노트의 표 caption 이어야 한다(제목·표 이름이 바뀌면 여기도 고친다).
 * - 잎 글자는 그 서브노트(정의·키워드·표·메모)에 있는 글자여야 한다 — 지어 넣지 않는다.
 * - null 은 그 표를 갈래·퀴즈에서 뺀다는 뜻(풀이·예제·근거 조문 표).
 */
import { readFileSync } from "node:fs";
import { subnoteByTitle } from "@/data/textbookSubnotes";
import { cellName } from "@/lib/tableNames";

const fix = JSON.parse(readFileSync("src/data/topicInnerFix.json", "utf8")) as Record<string, Record<string, string[] | null>>;
const sq = (x: string) => x.toLowerCase().replace(/[\s·,./()（）[\]\-–~'"‘’“”:;→]/g, "");
const pieces = (w: string): string[] => {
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
let errors = 0;
let tables = 0;
for (const [title, byCap] of Object.entries(fix)) {
  const s = subnoteByTitle(title);
  if (!s || s.title !== title) {
    console.log(`✗ 토픽 없음: ${title}`);
    errors++;
    continue;
  }
  const text = sq([s.title, s.definition, ...(s.keywords ?? []), ...s.tables.flatMap((t) => [t.caption, ...t.headers, ...t.rows.flat()]), ...(s.notes ?? []), ...(s.subDefs ?? []).map((x) => x.name), ...(s.defPair ?? []).map((x) => x.name)].join(" "));
  for (const [cap, want] of Object.entries(byCap)) {
    tables++;
    // 「표 이름#2」 = 이름이 같은 표 가운데 둘째
    const m = cap.match(/^(.*)#(\d+)$/);
    const sameCap = m ? s.tables.filter((t) => cellName(t.caption) === m[1]).length >= Number(m[2]) : false;
    if (cap !== "키워드" && !sameCap && !s.tables.some((t) => cellName(t.caption) === cap)) {
      console.log(`✗ 표 없음: ${title} › ${cap}`);
      errors++;
    }
    const unknown = (want ?? []).flatMap(pieces).filter((w) => !text.includes(sq(w)));
    if (unknown.length) {
      console.log(`✗ 교재에 없는 글자: ${title} › ${cap} — ${unknown.join(" | ")}`);
      errors++;
    }
  }
}
// 듣기에만 보태는 줄(src/data/listenExtra.json) — 이름·설명이 교재 글자인지 같은 방법으로 본다. 표 이름은 「종류」이거나 교재 글자
const extra = JSON.parse(readFileSync("src/data/listenExtra.json", "utf8")) as Record<string, { cap: string; names: string[]; descs?: string[]; mn?: string }[]>;
for (const [title, list] of Object.entries(extra)) {
  const s = subnoteByTitle(title);
  if (!s || s.title !== title) {
    console.log(`✗ 듣기 보탬 — 토픽 없음: ${title}`);
    errors++;
    continue;
  }
  const text = sq([s.title, s.definition, ...(s.keywords ?? []), ...s.tables.flatMap((t) => [t.caption, ...t.headers, ...t.rows.flat()]), ...(s.notes ?? [])].join(" "));
  for (const e of list) {
    const words = [...(e.cap === "종류" ? [] : [e.cap]), ...e.names, ...(e.descs ?? []).flatMap((d) => d.split(", ")), ...(e.mn ? [e.mn] : [])];
    const unknown = words.filter((w) => !text.includes(sq(w)));
    if (unknown.length || (e.descs && e.descs.length !== e.names.length)) {
      console.log(`✗ 듣기 보탬 — 교재에 없는 글자: ${title} › ${e.cap} — ${unknown.join(" | ")}`);
      errors++;
    }
  }
}
console.log(`바로잡은 갈래 ${Object.keys(fix).length}개 토픽 · 표 ${tables}장`);
console.log(errors ? `오류 ${errors}건 FAIL` : "PASS");
if (errors) process.exit(1);
