/**
 * 갈래 검수 결과(JSON 여러 개)를 topicInnerFix.json 에 합친다.
 *   npx tsx scripts/apply-inner-review.ts <검수 결과 폴더>
 *
 * 폴더 안 파일마다 { inner: [{ topic, caption, want: [잎 …] | null }] }. caption = 교재 표 이름 그대로(또는 "키워드").
 * 교재 서브노트에 없는 글자가 든 want 는 버린다(지어 넣은 이름이 지도에 올라가지 않게). 2026-11-29 전수 검수 때 썼다 — 지침은 CLAUDE.md 「토픽 지도 전수 검수」.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { subnoteByTitle } from "@/data/textbookSubnotes";
import { cellName } from "@/lib/tableNames";

const dir = process.argv[2];
const P = "src/data/topicInnerFix.json";
const fix = JSON.parse(readFileSync(P, "utf8")) as Record<string, Record<string, string[] | null>>;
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
let ok = 0;
let bad = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
  const d = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
  for (const it of d.inner ?? []) {
    const s = subnoteByTitle(it.topic);
    if (!s || s.title !== it.topic) {
      bad++;
      console.log(`?? ${f} 토픽 없음: ${it.topic}`);
      continue;
    }
    const cap = it.caption === "키워드" ? "키워드" : cellName(it.caption ?? it.branch ?? "");
    let key = cap;
    if (cap !== "키워드" && !s.tables.some((t) => cellName(t.caption) === cap)) {
      const near = s.tables.find((t) => cellName(t.caption).includes(cap) || cap.includes(cellName(t.caption)));
      if (!near) {
        bad++;
        console.log(`?? ${f} 표 없음: ${it.topic} › ${cap}`);
        continue;
      }
      key = cellName(near.caption);
    }
    const text = sq([s.title, s.definition, ...(s.keywords ?? []), ...s.tables.flatMap((t) => [t.caption, ...t.headers, ...t.rows.flat()]), ...(s.notes ?? []), ...(s.subDefs ?? []).map((x) => x.name), ...(s.defPair ?? []).map((x) => x.name)].join(" "));
    const unknown = ((it.want ?? []) as string[]).flatMap(pieces).filter((w) => !text.includes(sq(w)));
    if (unknown.length) {
      bad++;
      console.log(`✗ ${f} ${it.topic} › ${key} — 교재에 없는 글자: ${unknown.join(" | ").slice(0, 200)}`);
      continue;
    }
    (fix[s.title] ??= {})[key] = it.want ?? null;
    ok++;
  }
}
writeFileSync(P, "{\n" + Object.keys(fix).sort().map((k) => JSON.stringify(k) + ": " + JSON.stringify(fix[k])).join(",\n") + "\n}\n");
console.log({ 반영: ok, 버림: bad, 토픽: Object.keys(fix).length, 표: Object.values(fix).reduce((a, x) => a + Object.keys(x).length, 0) });
