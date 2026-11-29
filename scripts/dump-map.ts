/**
 * 토픽 지도에 실제로 그려지는 것을 과목 하나씩 글자로 뽑는다 — 올리기 전에 눈으로 훑는 용도.
 *
 *   npx tsx scripts/dump-map.ts SE            # 소프트웨어공학 전체
 *   npx tsx scripts/dump-map.ts SE 커버리지   # 제목에 「커버리지」가 든 토픽만
 *   npx tsx scripts/dump-map.ts SE --no-exam  # 교재 밖 토픽(노란 칩) 빼고
 *
 * 2026-11-29 자동 갈래(mapData.autoInner)를 한 과목도 뽑아 보지 않고 올렸다가 「코드커버리지 왜 이래 · 토픽지도 오류가 많네」를 들었다.
 * 지도 계층(topicTree)·교재 밖 토픽 자리(examTopics)·갈래 규칙을 고치면 이것으로 고친 과목을 통째로 본다.
 *
 * 줄 꼴:
 *   ■ 영역 / ▸ 분류 / 토픽(중요도) / └ 하위 토픽(관계) / ◦ 교재 밖 토픽(문항 수) / · 갈래 › 잎 | 잎 (🔎 = 서브 토픽 칩, [..] = 가지 안의 잎)
 */
import { TOPICS_BY_CAT, innerOf, type InnerNode, type MapTopic } from "@/app/map/mapData";
import { parentLink } from "@/data/topicParents";
import { COURSE_TOPICS } from "@/data/curriculum";
import { DOMAIN_LABEL } from "@/lib/domains";

const code = process.argv[2] ?? "SE";
const only = process.argv.slice(3).find((a) => !a.startsWith("--"));
const noExam = process.argv.includes("--no-exam");
const label = (DOMAIN_LABEL as Record<string, string>)[code];
const list = ((TOPICS_BY_CAT as Record<string, MapTopic[]>)[label] ?? []).filter((t) => !(noExam && t.exam));
if (!list.length) {
  console.error(`과목 코드를 모르겠다: ${code} (${Object.keys(DOMAIN_LABEL).join(" ")})`);
  process.exit(1);
}
const order = new Map((COURSE_TOPICS[code] ?? []).map((t, i) => [t.title, i + 1]));
const inList = new Set(list.map((t) => t.title));
const upOf = (t: MapTopic): string | undefined => {
  if (t.under && inList.has(t.under.parent)) return t.under.parent;
  const p = parentLink(t.title);
  return p && p.parent !== t.title && inList.has(p.parent) ? p.parent : undefined;
};
const kids = (title: string) => list.filter((t) => upOf(t) === title);
const leaf = (k: InnerNode): string => k.name + (k.sub ? "🔎" : "") + (k.kids.length ? `[${k.kids.map(leaf).join(", ")}]` : "");
const show = (t: MapTopic, depth: number) => {
  const pad = "    " + "  ".repeat(depth);
  const p = parentLink(t.title);
  const mark = t.exam ? "◦ " : depth ? "└ " : "";
  const tail = t.exam
    ? ` (교재 밖 · 기출 ${t.exam.past} · 전체 ${t.exam.n}${t.exam.legacy ? " · 예전 화면" : ""})`
    : ` (${t.priority ?? "-"}${order.has(t.title) ? ` · 교재 ${order.get(t.title)}번째` : ""}${depth && p ? ` · ${p.rel}: ${p.why}` : ""})`;
  console.log(pad + mark + t.title + tail);
  if (!t.exam) for (const b of innerOf(t.title)) console.log(pad + "    · " + b.name + (b.sub ? "🔎" : "") + (b.kids.length ? " › " + b.kids.map(leaf).join(" | ") : ""));
  for (const k of kids(t.title)) show(k, depth + 1);
};
let area = "";
let group = "";
for (const t of list) {
  if (upOf(t)) continue; // 상위 토픽 아래에서 그린다
  if (only && !t.title.includes(only) && !kids(t.title).some((k) => k.title.includes(only))) continue;
  if (t.area !== area) {
    area = t.area;
    group = "";
    console.log("\n■ " + area);
  }
  if (t.group !== group) {
    group = t.group;
    console.log("  ▸ " + group);
  }
  show(t, 0);
}
