/**
 * 지하철 퀴즈 자료 — 과목 하나의 토픽을 토픽 지도 차례로, 문제를 낼 재료만 골라 담는다.
 *
 * 2026-11-29 "지하철은 퀴즈형태로 점진적 암기를 하고싶어" · "기초가 없다 생각하고 시작 — 매번 문제가 기초가 없는데 많은걸 요구한다는 점, 지루하다는 점".
 * 그래서 새 토픽은 **먼저 짧게 보여 주고 방금 본 것만 묻는다**: 왜 있나·먼저 알아둘 말 → 어떻게 돌아가나 → 교재 정의 → 표 한 장.
 * 앞의 두 장은 처음 보는 사람용 풀이(topicWhy·topicBasics — 학습 길잡이)이고, 뒤의 두 장은 교재 서브노트 그대로다.
 * 같은 날 "기술사는 객관식이 아니라 답안지에 적어야할 키워드 하나하나가 중요" — 교재 정의부터는 고르기가 아니라 **적기**다:
 * 정의의 강조어(**굵게**) 빈칸 · 특징 · 교재 키워드 · 표 항목 이름. 답은 전부 교재 서브노트 글자 그대로다(지어내지 않는다).
 * 문제는 화면(QuizClient)이 이 재료로 그때그때 만든다 — 여기서는 재료만 고른다.
 */
import "server-only";
import { subnoteByTitle, type SubnoteTable } from "@/data/textbookSubnotes";
import { readFlow } from "@/lib/readFlow";
import { glossFor } from "@/lib/gloss";
import { cellLines, cellName, isExampleTable, readTable, splitGroup, EMPTY_NAME } from "@/lib/tableNames";
import innerFix from "@/data/topicInnerFix.json";

export type QuizTable = {
  caption: string;
  /** 이 표가 말하는 것 한 줄(간글) */
  gloss?: string;
  /** 이름 — 설명 짝. 설명을 보고 이름을 적는 문제와, 백지로 쓰기의 목차가 된다. group 은 [묶음 | 이름 | 설명] 표의 묶음 */
  items: { name: string; desc: string; group?: string }[];
  /** 모든 이름에 설명이 붙어 있나 — 아니면 「설명 보고 이름 적기」는 못 내고 표 이름만 보고 적게 한다 */
  hinted: boolean;
  /** 묶음 열의 머리글(「구분」이면 서브노트를 옮기며 새로 지은 묶음일 때가 많다) · 손으로 바로잡은 표인가 — 듣기가 묶음을 읽을지 정할 때 본다 */
  groupHead?: string;
  fixed?: boolean;
};
export type QuizTopic = {
  /** 읽기 화면의 닻(#)이자 기록 열쇠 */
  id: string;
  title: string;
  /** 괄호를 뗀 짧은 이름 — 보기·머리에 쓴다 */
  name: string;
  area: string;
  group: string;
  priority?: string;
  /** 왜 있나 — 이것이 없을 때의 문제와 그래서 하는 일(학습 길잡이) */
  why?: string;
  /** 먼저 알아둘 말 [말, 뜻] */
  terms: [string, string][];
  /** 어떻게 돌아가나 — 한 문장에 한 걸음 */
  how: string[];
  ex?: string;
  /** 교재 정의(강조는 **굵게**) */
  def: string;
  /** 답안용 짧은 정의 — 「정의 고르기」 보기 */
  short: string;
  features: string[];
  keywords: string[];
  /** 두 개념 토픽의 개념별 정의 */
  concepts: { name: string; def: string }[];
  tables: QuizTable[];
};

/** 손으로 바로잡은 갈래(지도와 같은 자료) — 값이 null 인 표는 외울 이름이 없는 표(풀이·근거 조문 …)라 문제로도 안 쓴다 */
const INNER_FIX = innerFix as Record<string, Record<string, string[] | null>>;

/**
 * 표 한 장 → 외울 이름과 그 설명. 이름 칸은 지도 갈래와 같은 규칙(lib/tableNames)으로 고른다 —
 * 예전엔 여기서 따로 「3열이면 2열이 이름」이라고만 봐서 「Phase-Activity-Task 를 보고 "단계별 활동 순서" 를 적으라」는 문제가 나왔다(이름은 「절차」다).
 * 비교표와 풀이·예제 표는 문제로 못 만든다.
 */
function pairs(title: string, t: SubnoteTable, nth: number, o: Required<QuizOpts>): QuizTable | null {
  const cap0 = cellName(t.caption || "");
  // 한 토픽 안에 이름이 같은 표가 또 있으면 둘째부터는 「표 이름#2」 열쇠를 먼저 본다(스마트 시티 「주요 기술과 서비스」가 두 장)
  const fkey = nth > 1 && `${cap0}#${nth}` in (INNER_FIX[title] ?? {}) ? `${cap0}#${nth}` : cap0;
  // 풀이·예제 표는 뺀다 — 손으로 이름을 적어 둔 표(베이즈 정리 「기본수식 및 용어」)는 읽는다
  if ((isExampleTable(cap0) && !INNER_FIX[title]?.[fkey]) || INNER_FIX[title]?.[fkey] === null) return null;
  const read = readTable(t, title);
  const fixed = INNER_FIX[title]?.[fkey];
  let raw: { name: string; desc: string; group?: string }[];
  if (fixed) {
    // 검수에서 손으로 바로잡은 표 — 이름은 그 목록대로, 설명은 그 이름이 든 행의 끝 칸(이름 칸이 끝 칸이면 설명 없음)
    const flat = (x: string) => x.replace(/\s/g, "");
    const descOf = (name: string) => {
      for (const r of t.rows) {
        const c = r.findIndex((cell) => cellLines(cell).some((l) => flat(l) === flat(name)) || flat(cellName(cell)) === flat(name));
        if (c >= 0 && c < r.length - 1) {
          const names = cellLines(r[c]);
          const descs = cellLines(r[r.length - 1]);
          const i = names.findIndex((l) => flat(l) === flat(name));
          return names.length > 1 && names.length === descs.length && i >= 0 ? descs[i] : descs.join(", ");
        }
      }
      return "";
    };
    raw = fixed.flatMap((w) => {
      const g = splitGroup(w);
      return g.names.map((name) => ({ name, desc: descOf(name), ...(g.group ? { group: g.group } : {}) }));
    });
  } else if (read.kind === "compare") return null;
  else raw = read.items;
  // 번호만 있는 이름·같은 이름은 뺀다
  const seen = new Set<string>();
  const items = raw
    .map((x) => ({ name: x.name, desc: x.desc, ...(x.group && x.group !== x.name ? { group: x.group } : {}) }))
    .filter((x) => {
      // 듣기는 같은 이름을 묶음 안에서만 가린다 — 묶음마다 되풀이되는 이름(TCP 혼잡제어의 Slow Start)이 뒤 묶음에서 빠지지 않게
      const k = (o.groupDup ? `${x.group ?? ""}|` : "") + x.name.replace(/\s/g, "");
      // 「정의 · 개념 · 공식 · 장점」 같은 말은 외울 이름이 아니다(2026-11-30 듣기 검수 — 「인터럽트 중첩은, 정의, …」로 읽혔다)
      if (Array.from(x.name.replace(/\s/g, "")).length < 2 || x.name.length > 60 || seen.has(k) || EMPTY_NAME.test(x.name.trim())) return false;
      seen.add(k);
      return true;
    });
  if (items.length < o.min) return null;
  return {
    caption: t.caption,
    items: items.slice(0, o.max),
    hinted: items.every((x) => x.desc.replace(/\s/g, "").length >= 3),
    ...(fixed ? { fixed: true } : read.kind === "grouped" ? { groupHead: (t.headers[0] || "").trim() } : {}),
  };
}

/** 표를 고르는 문턱 — 퀴즈는 이름 3개 이상·12개까지·표 4장. 듣기는 2개짜리 표(RM·EDF, 점추정·구간추정)도 읽고 더 길게 읽는다 */
export type QuizOpts = { min?: number; max?: number; tables?: number; groupDup?: boolean };
/** 과목 코드 → 문제 재료(토픽 지도 차례). 교재 서브노트가 없는 토픽은 뺀다 */
export function quizTopics(code: string, opts: QuizOpts = {}): QuizTopic[] {
  const o = { min: 3, max: 12, tables: 4, groupDup: false, ...opts };
  const out: QuizTopic[] = [];
  for (const b of readFlow(code)) {
    const s = subnoteByTitle(b.title);
    if (!s?.definition) continue;
    out.push({
      id: b.id,
      title: s.title,
      name: s.title.replace(/\s*[(（].*$/, "").trim() || s.title,
      area: b.area,
      group: b.group,
      priority: b.priority,
      why: b.why,
      terms: (b.basics?.terms ?? []).map((x) => [x[0], x[1]] as [string, string]),
      how: b.basics?.how ?? [],
      ex: b.basics?.ex,
      def: s.definition,
      short: s.defShort || s.definition.replace(/\*\*/g, ""),
      features: (s.features ?? []).slice(0, 3),
      keywords: (s.keywords ?? []).slice(0, 8),
      concepts: (s.defPair ?? s.subDefs ?? []).map((p) => ({ name: p.name, def: p.def })),
      tables: s.tables
        .map((t, i): QuizTable | null => {
          const cap = cellName(t.caption || "");
          const p = pairs(s.title, t, s.tables.slice(0, i + 1).filter((x) => cellName(x.caption || "") === cap).length, o);
          return p ? { ...p, gloss: glossFor(s)?.t[i] || undefined } : null;
        })
        .filter((x): x is QuizTable => !!x)
        .slice(0, o.tables),
    });
  }
  return out;
}
