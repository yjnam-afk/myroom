import { quizTopics, type QuizTopic } from "@/lib/quizData";
import { subnoteByTitle } from "@/data/textbookSubnotes";
import { FRAME_BY_CODE, frameOf } from "@/data/answerFrames";
import { cellLines, cellName, isExampleTable, readTable, OPEN_END } from "@/lib/tableNames";
import { sayName, type DrillTopic } from "@/lib/listenCore";
import { stripMnemTag } from "@/lib/mnemonic";
import innerFix from "@/data/topicInnerFix.json";
import listenExtra from "@/data/listenExtra.json";

const INNER_FIX = innerFix as Record<string, Record<string, string[] | null>>;
/**
 * 듣기에만 보태는 줄 — 표 읽기 규칙으로는 외울 이름이 안 나오는 토픽(표 이름이 곧 종류인 「거리 공식」, 번호 절차뿐인 「ARP」, 한 칸에 목록이 든 「프로토콜 경제」 …).
 * 2026-11-30 전수 검수에서 「정의·특징뿐」이라고 나온 토픽에 교재 표 글자 그대로 적었다(check-topic-inner-fix.ts 가 교재 글자와 대조한다). 표 이름 「종류」만 붙인 말이다.
 */
const EXTRA = listenExtra as Record<string, { cap: string; names: string[]; descs?: string[]; mn?: string }[]>;
/** 듣기는 퀴즈보다 넉넉히 읽는다 — 이름 2개짜리 표도, 긴 표도, 묶음마다 되풀이되는 이름도 */
export const LISTEN_OPTS = { min: 2, max: 24, tables: 6, groupDup: true };

/**
 * 표 이름 괄호 속 글이 두음이 아니라 풀이인 것 — 「왜도(비대칭성)」「인증 심사 영역(개념도)」「품질 특성(평가 항목)」.
 * 2026-11-30 전수 검수: 괄호 속 한글을 전부 두음으로 읽어 「두음, 양자 특성」「두음, 개념도」가 나왔다. 교재 두음은 뜻 없는 글자 묶음이다.
 */
const NOT_MNEMONIC =
  /계층|단계|절차|항목|솔루션|관계|복합|분류|융합|기술|프레임워크|제\d+조|개념도|대칭|뾰족|대체|정렬|오름차순|활용|세션|\d+종|오류|실익|양자|원리|함수|모드|요소|영역|방식|연계|가지|예시|가이드라인|해설집|위협|약점|합의/;
/** 교재 서브노트의 정의가 토픽 이름이 아니라 그 바탕 개념을 정의한 토픽 — 정의 줄의 주어를 교재대로 읽는다(교재 정의 머리의 「갈등:」「오픈소스:」「생체정보」) */
const SUBJECT: Record<string, string> = {
  "갈등관리": "갈등",
  "오픈소스 SW 보안위협": "오픈소스",
  "생체정보 보호 안내서(24.12)": "생체정보",
};
/** 교재 키워드 칸에 딴 토픽 키워드가 복사돼 있는 토픽(CLAUDE.md 「검수에서 나온 교재 자료 쪽 의심」) — 듣기에서는 키워드를 읽지 않는다 */
const NO_KEYWORDS = new Set([
  "Isolation Level(격리 레벨)",
  "아파치 카프카(Apache Kafka)",
  "DXaaS/DTaaS(Digital Transformation as a Service)",
  "스마트 팜(Smart Farm)",
  "VAE(Variational Autoencoder)",
  "A2A(Agent2Agent) 프로토콜",
]);

/**
 * 표 이름 → [읽을 이름, 두음, (괄호)에서 뽑은 두음 후보]. 두음은 [대괄호]와 「두음: …」. (괄호) 속 한글은 두음일 수도 풀이일 수도 있어
 * 후보로만 돌려주고, 그 표의 이름 머리글자와 맞는지 본 뒤에 쓴다(drillTopicOf). 짧은 풀이 괄호는 표 이름에 풀어 넣고 영문·긴 괄호는 뗀다
 */
function captionOf(caption: string): [string, string | null, string[]] {
  const mns: string[] = [];
  const maybe: string[] = [];
  let cap = caption.replace(/\s*\n\s*/g, " ").replace(/^참고\s*[:：]\s*/, "");
  cap = cap.replace(/\s*[—–-]?\s*두음\s*[:：]\s*([가-힣A-Za-z0-9 ]+)/, (_m, x: string) => {
    mns.push(x.trim());
    return "";
  });
  cap = cap.replace(/\s*\[([^\]]*)\]/g, (_m, x: string) => {
    if (/[가-힣]/.test(x) && !NOT_MNEMONIC.test(x) && !/=/.test(x)) mns.push(x.replace(/[()（）]/g, "").replace(/\s*\/\s*/g, ", ").trim());
    else if (/=/.test(x)) mns.push(x.split("=").pop()!.trim());
    return "";
  });
  cap = cap.replace(/\s*[(（]([^)）]*)[)）]/g, (_m, x: string) => {
    if (!/[가-힣]/.test(x)) return "";
    if (/^[가-힣A-Z0-9 ]{2,24}$/.test(x) && !NOT_MNEMONIC.test(x) && !/^제?\d/.test(x)) {
      maybe.push(x.trim());
      return `\u0000${maybe.length - 1}\u0000`;
    }
    return Array.from(x).length <= 12 ? ` ${x}` : "";
  });
  cap = cap.replace(/\s+/g, " ").trim();
  return [cap || caption, mns.length ? mns.join(", ") : null, maybe];
}
/** 두음 후보가 이 이름들의 머리글자로 이루어졌나 — 글자의 6할 이상이 어느 이름(낱말)의 첫째·둘째 글자일 때만 두음이다(「정상성 (시간에 따라 통계적 특성이 변하지 않는 상태)」는 풀이) */
function isMnemonicOf(cand: string, words: string[]): boolean {
  const heads = new Set<string>();
  for (const w of words)
    for (const part of w.split(/[\s·,/()（）\-&]+/)) {
      if (part[0]) heads.add(part[0].toUpperCase());
      if (part[1]) heads.add(part[1].toUpperCase());
    }
  const chars = Array.from(cand.replace(/\s/g, ""));
  return chars.length >= 2 && chars.filter((ch) => heads.has(ch.toUpperCase())).length * 10 >= chars.length * 6;
}
/** 후보 자리표(\u0000n\u0000)를 풀어 표 이름을 마무리한다 — 두음이면 떼고, 아니면 짧은 풀이만 표 이름에 남긴다 */
function settleCaption(cap: string, maybe: string[], words: string[]): [string, string[]] {
  const got: string[] = [];
  const out = cap
    .replace(/\s*\u0000(\d+)\u0000/g, (_m, i: string) => {
      const x = maybe[Number(i)];
      if (isMnemonicOf(x, words)) {
        got.push(x);
        return "";
      }
      return Array.from(x).length <= 12 ? ` ${x}` : "";
    })
    .replace(/\s+/g, " ")
    .trim();
  return [out, got];
}

/** 비교표 — [구분 | A | B] 를 「기준, A는 값, B는 값」으로 읽을 재료. 외울 표가 거의 없는 토픽(비교가 곧 내용)에서 읽는다 */
function compareTables(title: string): NonNullable<DrillTopic["x"]> {
  const s = subnoteByTitle(title);
  if (!s) return [];
  const ctx = [s.title, ...(s.keywords ?? [])].join(" ");
  const out: NonNullable<DrillTopic["x"]> = [];
  for (const t of s.tables) {
    const cap0 = cellName(t.caption || "");
    if (isExampleTable(cap0) || INNER_FIX[title]?.[cap0] === null) continue;
    if (readTable(t, ctx).kind !== "compare" && readTable(t, title).kind !== "compare") continue;
    const heads = t.headers.slice(1).map(cellName);
    const rows = t.rows
      // 칸 안의 줄 — 앞줄이 조사·관형형으로 끝나면 한 구절이 접힌 것이라 띄어서 잇는다(「데이터 발생한 / 현장 근거리」)
      .map((r) => [cellName(r[0]), heads.map((_h, i) => cellLines(r[i + 1] ?? "").reduce((a, x) => (a ? a + (OPEN_END.test(a) ? " " : ", ") + x : x), ""))] as [string, string[]])
      .filter(([label, vals]) => label && vals.some((v) => Array.from(v.replace(/\s/g, "")).length >= 2));
    if (heads.length >= 2 && heads.length <= 4 && rows.length >= 2) {
      const [c, , maybe] = captionOf(t.caption);
      out.push([settleCaption(c, maybe, heads)[0], heads, rows.slice(0, 8)]);
    }
  }
  return out.slice(0, 2);
}

/**
 * 듣기가 읽을 것 — 토픽 한 개의 재료. 정의·특징·표는 퀴즈와 같은 재료(교재 서브노트), 리드문은 서브노트 `lead`,
 * 개념도 틀·3단락은 사용자의 돌려막기 시트(topicFrames)다. 지어 넣지 않는다.
 * full = 표 항목 설명·키워드까지(「전부 / 자세히」 분량에서만 읽는다).
 */
export function drillTopicOf(q: QuizTopic, full: boolean): DrillTopic {
  const f = frameOf(q.title);
  const s = subnoteByTitle(q.title);
  // 두 개념 토픽(defPair)은 토픽 정의가 개념 정의를 이어 붙인 줄이다 — 개념마다 읽는다. 큰 개념 + 하위 개념(subDefs)은 토픽 정의도 읽는다
  const pair = !!s?.defPair?.length;
  const x = compareTables(q.title);
  const count = (m: string) => Array.from(m.split(",")[0].replace(/[^가-힣A-Za-z0-9]/g, "")).length;
  const tables = q.tables.map((tb, ti) => {
    const names = tb.items.map((it) => it.name);
    const [cap0, mn0, maybe] = captionOf(tb.caption);
    const [cap, more] = settleCaption(cap0, maybe, [...names, ...tb.items.map((it) => it.group ?? "")]);
    const mn = [mn0, ...more].filter(Boolean).join(", ") || null;
    // 설명 칸은 앞의 표 두 장만(1교시 답안의 표가 두 장이다). 설명이 없는 표는 이름만
    const descs = full && ti < 2 && tb.items.some((it) => it.desc) ? tb.items.map((it) => it.desc) : null;
    // 묶음 — 빈 묶음은 앞 묶음을 잇는다(묶음 이름과 같은 이름은 퀴즈 재료에서 묶음이 떼여 있다)
    let last = "";
    const filled = tb.items.map((it) => (last = it.group || last || (tb.items.some((x) => x.group) ? it.name : "")));
    const ng = new Set(filled.filter(Boolean)).size;
    // 묶음을 읽을까 — 교재 두음이 묶음 수와 맞으면 읽고(「정획적운관」), 이름 수와 맞으면 이름만(「상점비환」).
    // 두음으로 못 가리면: 검수에서 「묶음[이름 …]」으로 바로잡은 표는 읽고, 머리글이 「구분」인 표는 서브노트를 옮기며 새로 지은 묶음이 많아 이름만 읽는다(묶음마다 이름이 셋 이상이면 긴 목록을 끊어 읽으려고 묶음째 읽는다)
    const real = ng >= 2 && (mn && count(mn) === ng ? true : mn && count(mn) === names.length ? false : !!tb.fixed || !/^(구분|)$/.test(tb.groupHead ?? "구분") || names.length / ng >= 3);
    return [cap, names, mn, descs, real ? filled : null] as DrillTopic["l"][number];
  });
  for (const e of EXTRA[q.title] ?? []) {
    const row = [settleCaption(captionOf(e.cap)[0], captionOf(e.cap)[2], [])[0], e.names, e.mn ?? null, full && e.descs ? e.descs : null, null] as DrillTopic["l"][number];
    // 같은 이름의 표가 이미 읽히고 있으면 그 자리를 바꾼다(DNS 싱크홀 「적용 전후 비교」 — 「적용 전, 적용 후」만 읽혔다)
    const at = tables.findIndex((tb) => tb[0] === row[0]);
    if (at >= 0) tables[at] = row;
    else tables.push(row);
  }
  // 두음이 그 표의 항목 수와 안 맞고 딴 표와 맞으면 그 표로 옮긴다(IPv6 「구성도 [버터플파네호]」 — 두음은 기본 헤더 표의 필드 8개)
  const fits = (tb: DrillTopic["l"][number], n: number) => tb[1].length === n || (!!tb[4] && new Set(tb[4]).size === n);
  for (const tb of tables) {
    const mn = tb[2];
    if (!mn || mn.includes(",") || fits(tb, count(mn))) continue;
    const to = tables.find((o) => o !== tb && !o[2] && fits(o, count(mn)));
    if (to) {
      to[2] = mn;
      tb[2] = null;
    }
  }
  // 교재 키워드 끝에 적힌 두음(「환형 대기(상점비환)」)은 항목 수가 맞는 표에 붙인다
  for (const k of s?.keywords ?? []) {
    const m = k.match(/[(（[]([가-힣]{3,10})[)）\]]\s*$/)?.[1];
    if (!m || NOT_MNEMONIC.test(m) || stripMnemTag(k) === k) continue;
    const hit = tables.find((tb) => !tb[2] && (tb[1].length === m.length || (tb[4] && new Set(tb[4]).size === m.length)));
    if (hit) hit[2] = m;
  }
  return {
    n: SUBJECT[q.title] && !pair ? SUBJECT[q.title] : sayName(q.title),
    // 정의는 교재 문장 그대로 — 답안용으로 줄인 것(defShort)은 조사를 덜어 내 소리로 들으면 끊긴다
    d: pair ? "" : q.def.replace(/\*\*/g, "").trim() || q.short,
    f: q.features,
    k: full && !NO_KEYWORDS.has(q.title) ? q.keywords.slice(0, 8).map((k) => stripMnemTag(k) || k) : [],
    // 개념 이름 — 괄호를 떼면 같은 말이 되는 개념(감리/PMO 비교표의 PMO 제도 · PMO 조직)은 괄호 속까지 읽게 풀어 둔다
    c: q.concepts.slice(0, 4).map((c, _i, all) => {
      const bare = (x: string) => x.replace(/\s*[(（][^)）]*[)）]/g, "").trim();
      const twin = all.filter((o) => bare(o.name) === bare(c.name)).length > 1;
      return [twin ? c.name.replace(/[()（）]/g, " ").replace(/\s+/g, " ").trim() : c.name, c.def] as [string, string];
    }),
    h: s?.lead || undefined,
    e: f ? ([FRAME_BY_CODE[f.group]?.name ?? "", f.type, f.target] as [string, string, string]) : undefined,
    l: tables,
    ...(x.length ? { x } : {}),
  };
}

/** 「🎧 듣기」 화면의 토픽 — id(기억용) · 중요도 · 분류 이름이 붙는다. 차례는 토픽 지도 차례 */
export type ListenTopic = DrillTopic & { id: string; p: string; g: string; /** 교재 토픽 제목(토픽 설명으로 가는 링크·검수용) */ t: string };
export function listenTopics(code: string): ListenTopic[] {
  return quizTopics(code, LISTEN_OPTS).map((q) => ({ ...drillTopicOf(q, true), id: `${code}:${q.id}`, p: q.priority ?? "", g: q.group, t: q.title }));
}
