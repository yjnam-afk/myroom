/**
 * 듣기 카드 전부를 글자로 뽑는다 — 검수용. 빌드(`npm run build`) 뒤에 돌린다(과목 재료를 .next 의 정적 응답에서 읽는다. LISTEN_DIR 로 다른 폴더를 줄 수 있다).
 *   npx tsx scripts/dump-listen.ts <과목코드|all> [폴더]
 * 토픽마다: 번호 · 이름 · 중요도 · 분류, 「핵심」 카드 줄(=), 「자세히」에서만 더 읽는 줄(+).
 *   npx tsx scripts/dump-listen.ts review <폴더> [묶음 크기]   — 검수 묶음: 카드 + 그 토픽의 교재 표·키워드 원문(과목마다 묶음 크기씩 나눈 파일)
 */
import fs from "node:fs";
import path from "node:path";
import { cardLines } from "../src/lib/listenCore";
import type { ListenTopic } from "../src/lib/listenData";

import { subnoteByTitle } from "@/data/textbookSubnotes";

const [which = "all", outDir, chunkArg] = process.argv.slice(2);
const flatCell = (c: string) => (c || "").replace(/\s*\n\s*/g, " / ").trim();
if (which === "review") {
  const size = Number(chunkArg) || 40;
  const dir0 = process.env.LISTEN_DIR || ".next/server/app/api/listen";
  for (const f of fs.readdirSync(dir0).filter((x) => x.endsWith(".body")).sort()) {
    const code = f.replace(".body", "");
    const ts = JSON.parse(fs.readFileSync(path.join(dir0, f), "utf8")) as ListenTopic[];
    for (let i = 0, part = 1; i < ts.length; i += size, part++) {
      const out: string[] = [];
      ts.slice(i, i + size).forEach((t, k) => {
        const s = subnoteByTitle(t.t);
        out.push(`#${i + k + 1} «${t.t}» [${t.p || "등급 없음"}] (${t.g})`, "  듣기 카드:");
        const base = cardLines(t, 0);
        for (const l of cardLines(t, 2)) out.push(`    ${base.includes(l) ? "=" : "+"} ${l}`);
        out.push("  교재 원문:");
        out.push(`    정의: ${s?.definition ?? ""}`);
        if (s?.features?.length) out.push(`    특징: ${s.features.join(" | ")}`);
        if (s?.keywords?.length) out.push(`    키워드: ${s.keywords.join(" | ")}`);
        (s?.tables ?? []).forEach((tb, n) => {
          out.push(`    [표${n + 1}] caption: ${tb.caption} ‖ 머리글: ${tb.headers.join(" | ")}`);
          for (const r of tb.rows) out.push(`        ${r.map(flatCell).join(" ‖ ")}`);
        });
        out.push("");
      });
      const name = ts.length > size ? `${code}-${part}` : code;
      fs.writeFileSync(path.join(outDir, `${name}.txt`), out.join("\n"));
      console.log(name, Math.min(size, ts.length - i), "토픽", Math.round(out.join("\n").length / 1000), "KB");
    }
  }
  process.exit(0);
}
const dir = process.env.LISTEN_DIR || ".next/server/app/api/listen";
const codes = which === "all" ? fs.readdirSync(dir).filter((f) => f.endsWith(".body")).map((f) => f.replace(".body", "")) : [which];
for (const code of codes) {
  const ts = JSON.parse(fs.readFileSync(path.join(dir, `${code}.body`), "utf8")) as ListenTopic[];
  const out: string[] = [];
  ts.forEach((t, i) => {
    out.push(`#${i + 1} ${t.n} [${t.p || "등급 없음"}] (${t.g})`);
    const base = cardLines(t, 0);
    const full = cardLines(t, 2);
    for (const l of full) out.push(`${base.includes(l) ? "  =" : "  +"} ${l}`);
    out.push("");
  });
  const text = out.join("\n");
  if (outDir) fs.writeFileSync(path.join(outDir, `${code}.txt`), text);
  else console.log(text);
  if (outDir) console.log(code, ts.length, "토픽", text.split("\n").length, "줄", Math.round(text.length / 1000), "KB");
}
