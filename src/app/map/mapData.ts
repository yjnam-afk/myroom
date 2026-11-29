/**
 * 토픽 지도 자료 — 지도·비교·암기표·묶음 보기가 함께 쓰는 토픽 목록과 찾기 함수.
 * (2026-11-15 MapClient.tsx 1,553줄을 보기별 파일로 나누며 떼어 냈다. 내용은 그대로다.)
 */
import topics from "@/data/topics.json";
import { compareSets } from "@/data/compareSets";
import { memoryTables } from "@/data/memoryTables";
import {
  SUBNOTES,
  subnoteByTitle,
  subnoteByAlias,
} from "@/data/textbookSubnotes";
import { DOMAIN_LABEL, domainLabel, sortDomains } from "@/lib/domains";
import { treePlaces } from "@/data/topicTree";
import { courseEntries } from "@/lib/courseOrder";
import type { TextbookSubnote } from "@/data/textbookSubnotes";
import { planInfo, levelOrder } from "@/lib/studyPlan";
import { matchSubnoteTitle, findSubnoteByContent } from "@/lib/matchSubnote";
import { topicForConcept } from "@/lib/relatedTopics";
import { explainHref as topicHref } from "@/lib/links";
import { IMP_ORDER } from "@/lib/badges";
import { TOPIC_INNER, type Inner } from "@/data/topicInner";
import examTopics from "@/data/examTopics.json";
import { subTopicsOf, type SubTopic } from "@/data/subTopics";

export type Topic = {
  id: string;
  title: string;
  category: string;
  group: string;
  importance: string;
  summary: string;
  source?: string;
  /** 커리큘럼에 적어 둔 학습 레벨(암기·숙지·점검·참고) — 없을 수 있다. */
  level?: string;
  /** 왜 그 레벨인지 한 줄 메모 */
  levelNote?: string;
};

// ── 심화반 서브노트를 토픽지도에 통합 ─────────────────────────────────
// topics.json(기존 8도메인)에 없는 심화반 토픽 389+개를 과목별 도메인으로 합친다.
// 컴퓨터구조·운영체제·확률통계·자료구조·알고리즘은 새 도메인으로 생긴다.
// 과목 이름·순서는 lib/domains 한 곳에서만 정한다.
const COURSE_CAT = DOMAIN_LABEL;
// 교재에 같은 토픽이 있는 예전 항목은 빼고(아래 ALL), 교재 것만 남긴다.
// ★중복 판정 기준은 "남은 예전 토픽"이어야 한다★ — 전체 topics 로 비교하면
// 이미 제외된 예전 토픽과 제목이 같다는 이유로 교재 서브노트까지 빠져
// 지도에서 그 토픽이 통째로 사라진다(파이프라인·교착상태 등 94개).
const LEGACY_KEPT: Topic[] = (topics as Topic[]).filter(
  (t) => !subnoteByAlias(t.id, t.title),
);
const KNOWN = new Set(LEGACY_KEPT.map((t) => t.title));
const SUBNOTE_TOPICS: Topic[] = SUBNOTES.filter((s) => !KNOWN.has(s.title)).map(
  (s, i) => {
    const cat = COURSE_CAT[s.course] || s.course;
    const p = planInfo(s.title, s.topicId);
    return {
      id: `sn-${i}`,
      title: s.title,
      category: cat,
      group: `심화반 ${cat} 서브노트`,
      importance: p?.priority || "중",
      summary: s.defShort || "",
      source: "심화반",
      level: p?.level,
      levelNote: p?.note,
    };
  },
);

// 예전 토픽도 과목 이름을 정식 이름으로 맞추고, 커리큘럼에 있으면 레벨을 붙인다.
// (이름을 안 맞추면 "SW공학"처럼 같은 과목이 칩 두 개로 갈라진다.)
const withPlan = (t: Topic): Topic => {
  const p = planInfo(t.title);
  return {
    ...t,
    category: domainLabel(t.category),
    level: t.level ?? p?.level,
    levelNote: t.levelNote ?? p?.note,
  };
};
// 예전(기필반) 토픽은 회독 진도가 걸려 있어 지우지 않고 「예전 토픽 묶음」 탭에 둔다 —
// 교재와 표기가 달라 헷갈리게 했다. 교재 토픽은 토픽 탭(TOPICS_BY_CAT)이 교재 순서로 보여 준다.
export const LEGACY_TOPICS: Topic[] = LEGACY_KEPT.map(withPlan);
export const ALL: Topic[] = [...LEGACY_KEPT, ...SUBNOTE_TOPICS].map(withPlan);
// 분류 칩 순서는 데이터 분포가 아니라 심화반 커리큘럼 진행 순서를 따른다.
// 예전엔 topics.json 등장 순서라, topics.json 에 아예 없는 운영체제·컴퓨터구조·
// 알고리즘·자료구조가 맨 뒤로 밀려 화면 밖으로 나갔다(1주차 과목인데도).
export const CATS = sortDomains(Array.from(new Set(ALL.map((t) => t.category))));

// ── 토픽 탭 — 과목마다 교재 CONTENTS 순서 그대로 ─────────────────────
// 2026-10-11 "토픽 지도가 왜 토픽 위주가 아니지?" — 지도가 비교 세트(서브노트 표를 자른 것)로
// 열리고, 토픽은 맨 끝 탭에서 가나다순 한 묶음이었다. 이제 토픽이 첫 탭이고 교재 목차 순서로
// 늘어놓으며, 토픽을 펼치면 그 토픽의 표와 이어진 토픽(표 안에 서로 나오는 것)이 보인다.
export type MapTopic = {
  title: string;
  priority?: string;
  level?: string;
  note?: string;
  summary: string;
  /** 교재 서브노트 — 없으면 CONTENTS 에만 있고 아직 정리 전 */
  sub?: TextbookSubnote;
  /** 지도 영역 · 분류(topicTree) */
  area: string;
  group: string;
  /** 교재 밖 토픽 — 기출·모의고사에 나오지만 교재에 쪽이 없는 주제(examTopics.json). legacy = 예전(기필반) 토픽 화면이 있다 */
  exam?: { n: number; past: number; legacy?: boolean };
  /** 교재 밖 토픽이 딸린 교재 토픽 — 지도에서 그 토픽 아래에 그린다 */
  under?: { parent: string; rel: string };
  /** 전체 지도의 잎(과목의 영역) — 누르면 그 과목 지도로 간다 */
  go?: string;
  /** 전체 지도 잎에 쓰는 이름·숫자·빈도 */
  label?: string;
  count?: number;
  heatN?: number;
};
/** 교재 밖 토픽 자료 한 줄 — scripts/build-exam-topics.py 가 조사(survey-topics.ts) 결과와 배치표로 만든다 */
type ExamTopic = { name: string; code: string; area: string; group: string; under?: string; rel?: string; legacy?: boolean; n: number; past: number };
export const TOPICS_BY_CAT: Record<string, MapTopic[]> = (() => {
  // 과목 안 자리는 토픽 계층(topicTree) — 영역 → 분류 → 토픽 → 하위 토픽. 계층에 없는 토픽은 맨 뒤.
  const out: Record<string, MapTopic[]> = {};
  for (const [code, label] of Object.entries(DOMAIN_LABEL)) {
    const place = treePlaces(code);
    const list = courseEntries(code).map((e, i) => {
      const at = place.get(e.title);
      const p = e.plan ?? (e.sub ? planInfo(e.sub.title, e.sub.topicId) : null);
      const t: MapTopic = {
        title: e.title,
        priority: p?.priority,
        level: p?.level,
        note: p?.note,
        summary: e.sub?.defShort ?? "",
        sub: e.sub,
        area: at?.area ?? "미분류",
        group: at?.group ?? "",
      };
      return { t, k: at ? at.i : 100000 + i };
    });
    const topics = list.sort((x, y) => x.k - y.k).map((x) => x.t);
    // 교재 밖 토픽을 같은 영역·분류의 교재 토픽 뒤에 끼운다(많이 나온 것부터). 분류가 새것이면 그 영역 끝, 영역이 새것이면 맨 뒤.
    const have = new Set(topics.map((t) => t.title));
    const extra = (examTopics as ExamTopic[]).filter((e) => e.code === code && !have.has(e.name)).sort((a, b) => b.past - a.past || b.n - a.n);
    for (const e of extra) {
      const up = e.under ? topics.find((t) => t.title === e.under) : undefined;
      const area = up?.area ?? e.area;
      const group = up?.group ?? e.group;
      const t: MapTopic = {
        title: e.name,
        summary: "",
        area,
        group,
        exam: { n: e.n, past: e.past, legacy: e.legacy },
        under: up && !up.exam ? { parent: up.title, rel: e.rel ?? "종류" } : undefined,
      };
      const last = (f: (x: MapTopic) => boolean) => {
        for (let i = topics.length - 1; i >= 0; i--) if (f(topics[i])) return i;
        return -1;
      };
      const at = last((x) => x.area === area && x.group === group);
      const at2 = at >= 0 ? at : last((x) => x.area === area);
      if (at2 >= 0) topics.splice(at2 + 1, 0, t);
      else topics.push(t);
      have.add(e.name);
    }
    out[label] = topics;
  }
  return out;
})();
export const ALL_MAP_TOPICS: { cat: string; t: MapTopic }[] = Object.entries(TOPICS_BY_CAT).flatMap(
  ([cat, list]) => list.map((t) => ({ cat, t })),
);

const nk = (s: string) => s.trim().toLowerCase().replace(/[\s()·,\-_/]/g, "");
/**
 * 토픽끼리 잇는 선 — 표 안에 서로 나오는 토픽.
 * ① 이 토픽의 표 항목이 다른 서브노트 제목이면(OSI 7 Layer 표의 「TCP」류) 아래로 잇고,
 * ② 다른 토픽의 표 항목에 이 토픽이 나오면 위로 잇는다.
 */
export function linksOf(title: string): string[] {
  const bareK = (x: string) => nk(x.replace(/\s*[(（][^)）]*[)）]/g, ""));
  const k = nk(title);
  const kb = bareK(title);
  const out: string[] = [];
  const add = (x?: string) => {
    if (x && nk(x) !== k && !out.includes(x)) out.push(x);
  };
  for (const set of compareSets) {
    if (set.ref && nk(set.ref) === k) {
      for (const it of set.items) {
        const hit = subnoteByTitle(it.name);
        if (hit && (nk(hit.title) === nk(it.name) || bareK(hit.title) === bareK(it.name))) add(hit.title);
      }
    } else if (set.items.some((it) => nk(it.name) === k || (kb.length >= 2 && bareK(it.name) === kb))) {
      add(set.ref);
    }
  }
  return out.slice(0, 8);
}

export const IMP_BADGE: Record<string, string> = {
  상: "border-amber-300 bg-amber-50 text-amber-700",
  중: "border-slate-200 bg-slate-50 text-slate-600",
  하: "border-slate-200 bg-white text-slate-400",
  출제예상: "border-brand-200 bg-brand-50 text-brand-600",
};

/** 한 묶음(group)에 속한 토픽들을 중요도 순으로 정렬해 반환 */
export function groupsOf(items: Topic[]): { name: string; items: Topic[] }[] {
  const byGroup = new Map<string, Topic[]>();
  for (const t of items) {
    const key = t.group || "(기타)";
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key)!.push(t);
  }
  return Array.from(byGroup.entries())
    .map(([name, list]) => ({
      name,
      items: list
        .slice()
        // 학습계획에 레벨을 매긴 토픽이 먼저 온다(암기 → 숙지 → 점검 → 참고).
        // 레벨은 "지금 급한 것"이라 교재 중요도보다 앞선다.
        .sort(
          (a, b) =>
            levelOrder(a.level as never) - levelOrder(b.level as never) ||
            (IMP_ORDER[a.importance] ?? 9) - (IMP_ORDER[b.importance] ?? 9) ||
            a.title.localeCompare(b.title, "ko"),
        ),
    }))
    // 토픽 많은 묶음(핵심 클러스터)을 먼저, 같으면 이름순
    .sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name, "ko"));
}

// 비교·암기표 탭의 분류도 토픽 탭과 같은 커리큘럼 순서로 둔다.
// 세 탭이 서로 다른 순서로 깔리면 같은 화면에서 과목을 찾는 눈이 매번 다시 헤맨다.
export const CMP_CATS = sortDomains(Array.from(new Set(compareSets.map((s) => s.category))));
export const TBL_CATS = sortDomains(Array.from(new Set(memoryTables.map((t) => t.category))));
// 묶음 이름의 개행·중복공백 정규화(표시용) — 데이터엔 "병행 제어\n(...)" 같은 값이 섞여 있다.
export const cleanGroup = (name: string) => name.replace(/\s+/g, " ").trim();
// 토픽지도 → 설명 링크는 AI 자동 생성(auto=1) 없이 연다.
// 답안지 템플릿·교재 서브노트는 AI 없이 즉시 뜨고, AI 설명은 필요할 때만 버튼으로.
// 비교 세트 항목명("혼돈(Confusion)" 등)은 서브노트 제목과 다를 수 있어,
// 느슨 매칭으로 답안 템플릿이 있는 제목으로 바꿔 연다(없으면 이름 그대로).
export const explainHref = (name: string, parent?: string) => {
  const resolved =
    subnoteByTitle(name)?.title ||
    matchSubnoteTitle(name) ||
    findSubnoteByContent(name) ||
    // 항목명이 토픽 제목의 일부이거나 표기가 다른 경우(하이퍼바이저 → 가상화…)
    topicForConcept(name) ||
    // 하위 개념(SISD·1NF·빅뱅 통합 등)은 자기 토픽이 없다 — 묶음(부모) 토픽으로 보낸다.
    (parent
      ? subnoteByTitle(parent)?.title ||
        matchSubnoteTitle(parent) ||
        findSubnoteByContent(parent) ||
        topicForConcept(parent)
      : undefined) ||
    name;
  return topicHref(resolved);
};
// 표 1열처럼 "이름 칸"에 링크를 걸 수 있는지 — 구분선(│)·정도 표기(약/강)는 제외.
export const isLinkableName = (s: string) =>
  (s || "").replace(/[^0-9A-Za-z가-힣]/g, "").length >= 2;

// 비교 항목이 어디로든(교재 템플릿·예전 토픽 자료) 연결되는지 — 아니면 링크를 안 건다.
const TOPIC_TITLE_SET = (() => {
  const s = new Set<string>();
  for (const t of topics as Topic[]) {
    s.add(t.title.trim().toLowerCase().replace(/[\s()·,\-_/]/g, ""));
  }
  return s;
})();
export const hasAnyData = (name: string, parent?: string): boolean =>
  !!(
    subnoteByTitle(name)?.title ||
    matchSubnoteTitle(name) ||
    findSubnoteByContent(name) ||
    TOPIC_TITLE_SET.has(name.trim().toLowerCase().replace(/[\s()·,\-_/]/g, "")) ||
    topicForConcept(name) ||
    (parent ? hasAnyData(parent) : false)
  );

/** 토픽별 출제·답안 수 — 서버(page.tsx)가 센다 */
export type TopicStat = { past: number; ns: number; mock: number; ans: number; com: number; /** 내 정리 노트 수(myNotes) */ mine?: number };

// ── 토픽 안 갈래 — 토픽 칩 아래에 그리는 교재 속 구조(topicInner.ts) ─────────────────
export type InnerNode = { name: string; sub?: SubTopic; kids: InnerNode[] };
const headOf = (s: string) => s.replace(/\s*[(（].*$/, "").trim();
const innerCache = new Map<string, InnerNode[]>();

/**
 * 교재 표·키워드에서 자동으로 뽑은 갈래 — 표 캡션 › 이름 칸(비교표는 비교 대상), 그리고 교재 키워드.
 *
 * 2026-11-29 "토픽지도에서 교재 안 들어가도 웬만한 키워드 다 보이도록": 손으로 적은 갈래(TOPIC_INNER)는 네트워크 47개 토픽뿐이라
 * 나머지 과목은 토픽 이름만 보였다. 글자는 교재 서브노트 그대로다(지어 넣지 않는다) — 고르지 않고 뽑은 것이라 절차·비교 항목도 섞여 있다.
 * 손으로 갈래를 적은 토픽은 이것을 쓰지 않는다.
 */
/** 내용을 풀어 쓴 열의 머리글 — 이런 열은 이름 칸이 아니다 */
const GENERIC_HEAD = /설명|내용|상세|세부|특징|개요|개념|정의|의미|표기|예시|사례|장점|단점|비고|역할|기능|목적|방법|동작|원리|산출물|활동|효과|고려|필요성|Test Case|수식|공식|지표|입력|출력|결과/i;
/** 2열 머리글이 이것이면 2열은 설명이다(이름 칸이 아니다) */
const DESC_ONLY = /^(설명|내용|상세|상세 설명|상세 내용|세부 내용|주요 내용|비고|의미|정의|개념|개요|표기법|예시|사례)$/;
/** 이름이 못 되는 칸 글자 */
const EMPTY_NAME = /^(설명|내용|특징|장점|단점|장단점|표기법|비고|세부|예시|사례|구분|항목|상세|역할|기능|정의|개념|개요|목적|필요성|기타)$/;
/** 1열이 묶음 이름인 표의 머리글 */
const GROUP_HEAD = /^(구분|분류|측면|영역|관점|범주|계층|단계|유형|대분류)$/;
/** 칸 글자 다듬기 — 줄바꿈은 띄어쓰기로, 앞의 차례 번호(① · 1. · 1))만 뗀다. 「14개 …」「1분 …」의 숫자는 떼지 않는다 */
const cellName = (c: string) => (c || "").replace(/\s*\n\s*/g, " ").replace(/^(?:[①-⑳]|\d+[.)])\s*/, "").trim();
const cellLines = (c: string) => (c || "").split(/\n/).map((x) => cellName(x)).filter(Boolean);
const sqz = (x: string) => x.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
function autoInner(title: string): Inner[] {
  const s = subnoteByTitle(title);
  if (!s) return [];
  const seen = new Set<string>([sqz(title), sqz(headOf(title))]);
  const take = (names: string[], max: number, len = 26) => {
    const out: string[] = [];
    for (const raw of names) {
      const n = cellName(raw);
      const k = sqz(n);
      // 「장점 · 단점 · 특징 · 설명」처럼 어느 표에나 있는 말은 갈래가 못 된다
      if (k.length < 2 || n.length > len || seen.has(k) || EMPTY_NAME.test(n)) continue;
      seen.add(k);
      out.push(n);
      if (out.length >= max) break;
    }
    return out;
  };
  const out: Inner[] = [];
  for (const t of s.tables.slice(0, 5)) {
    const H = t.headers;
    const n = H.length;
    // 표 이름 앞의 토픽 이름은 뗀다 — 「서버리스 아키텍처(Serverless Architecture) 동작 방식」 → 「동작 방식」
    const cap0 = cellName(t.caption || "");
    const cut = [title, headOf(title)].reduce((c, x) => (x.length >= 2 && c.startsWith(x) && c.length > x.length + 1 ? c.slice(x.length) : c), cap0);
    const cap1 = cut.replace(/^\s*(?:[(（][^)）]*[)）])?\s*(?:의|에서의|에 대한)?\s*/, "").trim() || cap0;
    // 긴 표 이름은 뒤에 붙은 괄호 풀이를 뗀다 — 「코드 커버리지 종류 (포함 관계: SC ⊂ DC ⊂ …)」 → 「종류」
    const bare = cap1.replace(/\s*[(（[].*$/, "").trim();
    const cap = cap1.length > 22 && bare.length >= 2 ? bare : cap1;
    let kids: Inner[] = [];
    if (n >= 3 && H.slice(1).every((h) => !GENERIC_HEAD.test(h)) && (/비교/.test(cap) || /구분|비교|항목|기준|^$/.test(H[0]))) {
      // 비교표 — 비교 대상이 열 머리글이다 ([구분 | 3점 추정 | 모수 산정 | 유사 산정])
      kids = take(H.slice(1), 8);
    } else if (n >= 3 && !DESC_ONLY.test(H[1].trim())) {
      // [묶음 | 이름 | 설명 …] — 1열이 묶음이고 2열이 이름인 표인지 본다:
      // 1열이 되풀이되거나, 1열 머리글이 「구분·측면 …」이거나, 2열이 여러 줄짜리 이름 목록일 때. 2열이 긴 글(설명)이면 아니다
      const groups = new Map<string, string[]>();
      for (const r of t.rows) {
        const g = cellName(r[0]);
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g)!.push(...cellLines(r[1]));
      }
      const all = Array.from(groups.values()).flat();
      const short = all.length > 0 && all.reduce((a, x) => a + x.length, 0) / all.length <= 15;
      const multi = t.rows.filter((r) => cellLines(r[1]).length > 1).length;
      const grouped = short && (groups.size < t.rows.length || GROUP_HEAD.test(H[0].trim()) || (multi * 2 >= t.rows.length && !GENERIC_HEAD.test(H[1])));
      if (!grouped) kids = take(t.rows.map((r) => r[0]), 8);
      else if (Array.from(groups.values()).every((v) => v.length <= 1)) {
        // 묶음마다 이름이 하나뿐이면 한 잎으로 — 「SC 구문(Statement)」. 너무 길면 이름(2열)만
        kids = take(
          Array.from(groups, ([g, v]) => {
            if (!v[0] || sqz(v[0]) === sqz(g)) return g;
            const both = /[(（]/.test(g + v[0]) ? `${g} · ${v[0]}` : `${g}(${v[0]})`;
            return both.length <= 34 ? both : v[0];
          }),
          8,
          36,
        );
      } else {
        for (const [g, v] of Array.from(groups).slice(0, 6)) {
          const items = take(v, 6);
          if (g && g.length <= 26 && items.length) kids.push({ n: g, kids: items });
          else kids.push(...items);
        }
      }
    } else {
      // [이름 | 설명 …] — 1열이 이름. 1열짜리 목록은 칸 안의 줄이 항목이다
      kids = take(n === 1 ? t.rows.flatMap((r) => cellLines(r[0])) : t.rows.map((r) => r[0]), 8);
    }
    if (kids.length < 2) continue;
    if (cap) out.push({ n: cap, kids });
    else out.push(...kids);
  }
  // 교재 키워드 — 앞의 [두음] 표시는 떼고, 「구성요소들 전부」 같은 교재 메모는 뺀다
  const keys = take(
    (s.keywords ?? []).map((k) => k.replace(/^\[[^\]]+\]\s*(?=\S)/, "")).filter((k) => !/전부$|명칭$/.test(k.trim())),
    10,
  );
  if (keys.length) out.push({ n: "키워드", kids: keys });
  return out;
}
/**
 * 토픽 아래 갈래. 적어 둔 갈래(TOPIC_INNER)가 있으면 그것, 없으면 교재가 따로 정의한 하위 개념(subDefs).
 * 이름이 서브 토픽이면 그 서브 토픽을 달고, 갈래에 안 나온 서브 토픽은 뒤에 붙인다(빠지는 것이 없게).
 */
export function innerOf(title: string): InnerNode[] {
  const hit = innerCache.get(title);
  if (hit) return hit;
  const subs = subTopicsOf(title);
  const used = new Set<string>();
  // 이름(또는 괄호 앞 머리 이름)이 같을 때만 서브 토픽으로 본다 — 별칭까지 보면 「Stop and Wait · Go-Back-N」이 모두 ARQ 칩이 된다
  // 딴 토픽의 서브 토픽은 이름이 같아도 잇지 않는다(SD-WAN 의 「망 분리」 ≠ 보안의 망 분리)
  const find = (n: string) => subs.find((st) => st.name === n || headOf(st.name) === n);
  const build = (x: Inner): InnerNode => {
    const n = typeof x === "string" ? x : x.n;
    const sub = find(n);
    if (sub) used.add(sub.name);
    return { name: sub?.name ?? n, sub, kids: typeof x === "string" ? [] : x.kids.map(build) };
  };
  const written = TOPIC_INNER[title];
  // 갈래를 손으로 안 적은 토픽은 교재 표·키워드에서 뽑는다(autoInner)
  const auto = written ? [] : autoInner(title);
  // 교재 하위 개념 — 이미 서브 토픽이 덮는 것(「선점형·비선점형 스케줄링」↔ 선점형 스케줄링)은 다시 그리지 않는다
  const concepts = (subnoteByTitle(title)?.subDefs ?? [])
    .map((d) => d.name)
    .filter((c) => !subs.some((st) => st.name.includes(headOf(c)) || st.aliases.some((a) => c.includes(a))));
  // 교재 표에서 뽑은 갈래에 같은 이름이 있으면 낱개로 또 그리지 않는다(화이트박스 테스트 — 「제어 구조 테스트 …」가 두 번 나왔다)
  const inAuto = new Set<string>();
  const note = (x: Inner) => {
    const n = typeof x === "string" ? x : x.n;
    inAuto.add(sqz(n)).add(sqz(headOf(n)));
    if (typeof x !== "string") x.kids.forEach(note);
  };
  auto.forEach(note);
  const loose = concepts.filter((c) => !inAuto.has(sqz(c)) && !inAuto.has(sqz(headOf(c))));
  const tree = written ? written.map(build) : [...loose.map((c) => build(c)), ...auto.map(build)];
  const out = [...tree, ...subs.filter((st) => !used.has(st.name)).map((st) => ({ name: st.name, sub: st, kids: [] }))];
  innerCache.set(title, out);
  return out;
}
