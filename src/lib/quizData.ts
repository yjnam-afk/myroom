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

export type QuizTable = {
  caption: string;
  /** 이 표가 말하는 것 한 줄(간글) */
  gloss?: string;
  /** 이름 — 설명 짝. 설명을 보고 이름을 고르는 문제와, 백지 떠올리기의 목차가 된다 */
  items: { name: string; desc: string }[];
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

const one = (c: string) => (c || "").replace(/\s*\n\s*/g, " ").trim();
const DESC = /설명|내용|특징|개요|역할|기능|의미|정의|개념|비고|방법|동작|원리|사례|예시|상세|활동|산출물|효과|목적/;

/** 표 한 장 → 이름·설명 짝. 비교표(축이 열인 표)와 1열 목록은 문제로 못 만든다 */
function pairs(t: SubnoteTable): QuizTable | null {
  const n = t.headers.length;
  let items: { name: string; desc: string }[] = [];
  if (n === 2) items = t.rows.map((r) => ({ name: one(r[0]), desc: one(r[1]) }));
  else if (n === 3 && DESC.test(t.headers[2])) items = t.rows.map((r) => ({ name: one(r[1]), desc: one(r[2]) }));
  else return null;
  // 번호만 있는 이름(① · 1.)·빈 칸·같은 이름은 뺀다
  const seen = new Set<string>();
  items = items.filter((x) => {
    const bare = x.name.replace(/^[①-⑳\d.)\s]+/, "");
    if (bare.length < 2 || x.desc.length < 4 || seen.has(x.name)) return false;
    seen.add(x.name);
    return true;
  });
  return items.length >= 3 ? { caption: t.caption, items: items.slice(0, 10) } : null;
}

/** 과목 코드 → 문제 재료(토픽 지도 차례). 교재 서브노트가 없는 토픽은 뺀다 */
export function quizTopics(code: string): QuizTopic[] {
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
          const p = pairs(t);
          return p ? { ...p, gloss: glossFor(s)?.t[i] || undefined } : null;
        })
        .filter((x): x is QuizTable => !!x)
        .slice(0, 4),
    });
  }
  return out;
}
