/**
 * 정의 끝말(종개념) 검사 — 2026-12-26 "정의를 쓸 때 아키텍처, 프레임워크 등 정확히 하지 않으면 점수를 안 준대 … 앞으로도 신경써야 하는 중대문제".
 *
 *   npx tsx scripts/check-def-class.ts
 *
 * 답안의 정의는 「[특징·목적] + [종개념]」 한 문장이고, 맨 끝 종개념(아키텍처·프레임워크·모델·방법론·기법·알고리즘·프로토콜·표준·제도 …)이
 * 그 토픽의 정체와 맞아야 한다. `src/data/defClass.json` 의 `cls`(토픽 → 맞는 끝말, 두 개념·하위 개념은 「토픽 ▸ 개념」)와
 * 교재 서브노트의 답안지용 정의(`defShort`, 개념별 `def`)가 그 끝말로 끝나는지 본다.
 *  - 끝말이 없는 토픽 → 오류(새 토픽을 넣으면 끝말도 적는다).
 *  - 정의가 그 끝말로 안 끝남 → 오류. 끝말만 바꿔서는 못 고치는 것(종개념이 문장 가운데 있거나 정의가 딴 대상을 풀이)은 `todo` 에 까닭과 함께 적어 둔다.
 * `fixed` 는 교재 끝말을 바로잡은 기록(교재가 원래 어떻게 끝났는지)이다.
 */
import { SUBNOTES } from "../src/data/textbookSubnotes";
import data from "../src/data/defClass.json";

const cls = data.cls as Record<string, string>;
const todo = data.todo as Record<string, string>;
const sq = (t: string) => t.replace(/\s/g, "");
const tail = (s: string) =>
  s
    .replace(/\*\*/g, "")
    .trim()
    .replace(/\.$/, "")
    .replace(/\([^)]*\)\s*$/, "")
    .trim();
const ends = (def: string, c: string) => {
  const t = sq(tail(def));
  return t.endsWith(sq(c)) || t.endsWith(sq(c.split(/\s+/).pop() ?? c));
};

let errors = 0;
let checked = 0;
const seen = new Set<string>();
for (const s of SUBNOTES) {
  const ents: [string, string | undefined][] = [];
  ents.push([s.title, s.defPair?.length ? undefined : s.defShort ?? s.definition]);
  for (const p of s.defPair ?? []) ents.push([`${s.title} ▸ ${p.name}`, p.def]);
  for (const p of s.subDefs ?? []) ents.push([`${s.title} ▸ ${p.name}`, p.def]);
  for (const [key, def] of ents) {
    seen.add(key);
    const c = cls[key];
    if (!c) {
      console.error(`✗ 끝말 없음: ${key}`);
      errors++;
      continue;
    }
    if (def === undefined) continue; // 두 개념 토픽의 묶음 정의 — 개념마다 본다
    checked++;
    if (ends(def, c) || todo[key]) continue;
    console.error(`✗ 「${c}」로 안 끝남: ${key} — …${tail(def).slice(-18)}`);
    errors++;
  }
}
const stale = Object.keys(cls).filter((k) => !seen.has(k));
for (const k of stale) console.warn(`· 없는 토픽의 끝말(제목이 바뀌었나): ${k}`);
console.log(`정의 ${checked}개 검사 · 끝말 ${Object.keys(cls).length}개 · 다시 써야 하는 것(todo) ${Object.keys(todo).length}개 · 오류 ${errors}건 ${errors ? "FAIL" : "PASS"}`);
if (errors) process.exit(1);
