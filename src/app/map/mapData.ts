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
import { cellName, isExampleTable, readTable, splitGroup, EMPTY_NAME } from "@/lib/tableNames";
import innerFix from "@/data/topicInnerFix.json";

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
/** 이름이 못 되는 칸 글자 — 어느 표에나 있는 말, 클럭 번호(t0) 같은 것 */
const sqz = (x: string) => x.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
/** 손으로 바로잡은 갈래 — { 토픽 제목: { 갈래 이름: [잎 …] | null(그 가지를 뺀다) } }. 글자는 교재 표에 있는 것만(check-topic-inner-fix.ts) */
const INNER_FIX = innerFix as Record<string, Record<string, string[] | null>>;

function autoInner(title: string): Inner[] {
  return autoInnerParts(title).map((p) => p.node);
}
/** 「묶음[잎, 잎]」 표기 → 가지 */
function parseFix(w: string): Inner {
  const g = splitGroup(w);
  return g.group ? { n: g.group, kids: g.names } : w;
}
/** 갈래를 표마다 — cap0 은 교재 표 이름 그대로(손으로 바로잡을 때의 열쇠). 검수 스크립트가 쓴다 */
function autoInnerParts(title: string): { cap0: string; node: Inner }[] {
  const s = subnoteByTitle(title);
  if (!s) return [];
  const fix = INNER_FIX[title] ?? {};
  // 비교표 가리기에 쓰는 글자 — 이 토픽의 제목·키워드(비교 대상은 대개 토픽 자신이나 키워드다)
  const ctx = [s.title, ...(s.keywords ?? [])].join(" ");
  const self = new Set<string>([sqz(title), sqz(headOf(title))]);
  /** 표에서 뽑은 이름 전부 — 키워드 가지에서 같은 말을 또 그리지 않으려고 모은다 */
  const inTables = new Set<string>();
  // 같은 이름은 **그 표 안에서만** 한 번으로 친다. 표 사이에서까지 지우면 뒤 표의 항목이 깎인다(PMBOK 12원칙에서 「팀」이, BSC 4관점이 통째로 빠졌다)
  const take = (names: string[], max: number, seen: Set<string>, len = 60) => {
    const out: string[] = [];
    for (const raw of names) {
      const n = cellName(raw);
      // 같은 이름 가리기는 띄어쓰기만 떼고 본다 — 기호까지 떼면 O(N)·O(N²), H₀·H₁ 이 같은 말이 된다
      const k = n.toLowerCase().replace(/\s/g, "");
      if (Array.from(k).length < 2 || n.length > len || seen.has(k) || self.has(sqz(n)) || EMPTY_NAME.test(n)) continue;
      seen.add(k);
      inTables.add(k);
      out.push(n);
      if (out.length >= max) break;
    }
    return out;
  };
  const out: { cap0: string; node: Inner }[] = [];
  const capCount = new Map<string, number>();
  for (const t of s.tables.slice(0, 8)) {
    // 표 이름 앞의 토픽 이름은 뗀다 — 「서버리스 아키텍처(Serverless Architecture) 동작 방식」 → 「동작 방식」. 「BSC & IT-BSC 4관점」「I2C vs SPI」처럼 이름이 이어지면 안 뗀다
    const cap0 = cellName(t.caption || "");
    const cut = [title, headOf(title)].reduce((c, x) => (x.length >= 2 && c.startsWith(x) && /^(?:\s*[(（][^)）]*[)）])?\s*(?:의\s|에서의\s|에 대한\s|\s)\s*(?!vs\b|및\s|대\s)[^&/,·와과↔\s]/i.test(c.slice(x.length)) ? c.slice(x.length) : c), cap0);
    // 「의」는 조사일 때만 뗀다(뒤가 띄어쓰기) — 「감리 의무 대상」의 「의」를 떼어 「무 대상」이 됐었다
    const cut1 = cut.replace(/^\s*(?:[(（][^)）]*[)）])?\s*(?:(?:의|에서의|에 대한)\s+)?/, "").trim();
    // 떼고 남은 것이 두음 표시뿐이면(「Isolation Level [언커리씨]」) 떼지 않는다
    // 떼고 남은 말이 같은 토픽의 다른 표 이름 끝과 같으면 떼지 않는다 — 「레이더(RADAR) 동작 방식」을 「동작 방식」으로 줄이면 「라이다(LiDAR) 동작 방식」과 구분이 안 된다
    // (두 개념 토픽에서만 — 다른 표 이름의 앞머리가 제목 속 다른 개념 이름일 때)
    const clash =
      cut1 !== cap0 &&
      s.tables.some((o) => {
        const oc = cellName(o.caption || "");
        if (o === t || !oc.endsWith(cut1)) return false;
        const head = oc.slice(0, oc.length - cut1.length).trim().replace(/의$/, "");
        return head.length >= 2 && title.includes(head) && !cap0.startsWith(head);
      });
    const cap1 = !clash && cut1.replace(/[(（[][^)）\]]*[)）\]]/g, "").trim().length >= 2 ? cut1 : cap0;
    // 긴 표 이름은 **끝에 붙은** 괄호 풀이만 뗀다 — 「종류 (포함 관계: SC ⊂ DC ⊂ …)」 → 「종류」. 가운데 괄호(「최대 힙(Max Heap)과 최소 힙」)는 그대로
    const bare = cap1.replace(/\s*[(（[][^)）\]]*[)）\]]\s*$/, "").trim();
    const cap = cap1.length > 22 && bare.length >= 2 ? bare : cap1;
    // 손으로 바로잡은 갈래 — 열쇠는 교재 표 이름 그대로(cap0). 이름이 같은 표가 또 있으면 둘째부터 「표 이름#2」를 먼저 본다
    const nth = (capCount.get(cap0) ?? 0) + 1;
    capCount.set(cap0, nth);
    const fkey = nth > 1 && `${cap0}#${nth}` in fix ? `${cap0}#${nth}` : cap0;
    if (fkey in fix) {
      const want = fix[fkey];
      if (want?.length) {
        const kids = want.map(parseFix);
        for (const k of kids) for (const w of typeof k === "string" ? [k] : (k.kids as string[])) inTables.add(w.toLowerCase().replace(/\s/g, ""));
        out.push({ cap0, node: { n: cap, kids } });
      }
      continue;
    }
    // 값을 따라가 본 풀이·예제 표는 갈래가 아니다(버블 정렬 단계, 다익스트라 계산 …)
    if (isExampleTable(cap0)) continue;
    const read = readTable(t, ctx);
    const seen = new Set<string>();
    let kids: Inner[] = [];
    // 비교표의 비교 대상에는 토픽 자신도 든다(FMEA 비교표의 FMEA)
    if (read.kind === "compare") kids = read.names.map(cellName).filter((x, i, a) => x.length >= 2 && !EMPTY_NAME.test(x) && a.indexOf(x) === i).slice(0, 8);
    else if (read.kind === "names") kids = take(read.items.map((x) => x.name), 14, seen);
    else {
      const groups = new Map<string, string[]>();
      for (const it of read.items) groups.set(it.group ?? "", [...(groups.get(it.group ?? "") ?? []), it.name]);
      const pairs = Array.from(groups, ([g, v]) => (!g || sqz(v[0] ?? "") === sqz(g) || EMPTY_NAME.test(g) ? v[0] : /[(（]/.test(g + v[0]) ? `${g} · ${v[0]}` : `${g}(${v[0]})`));
      if (Array.from(groups.values()).every((v) => v.length === 1) && pairs.every((x) => x.length <= 40)) {
        // 묶음마다 이름이 하나뿐이면 한 잎으로 — 「SC 구문(Statement)」「연속 점유(Burst Mode)」
        kids = take(pairs, 14, seen, 60);
      } else {
        for (const [g, v] of Array.from(groups).slice(0, 10)) {
          // 같은 이름 가리기는 묶음 안에서만 — 묶음을 넘어 지우면 단계마다 되풀이되는 항목이 뒤 묶음에서 통째로 빠진다(감리 점검 표)
          const items = take(v, 10, new Set<string>());
          if (!items.length) continue;
          // 묶음에 이름이 하나이고 묶음 이름과 같은 말이면(「요구사항 분석[요구사항 분석]」) 잎으로만
          if (g && g.length <= 30 && !(items.length === 1 && sqz(items[0]) === sqz(g))) kids.push({ n: g, kids: items });
          else kids.push(...items);
        }
      }
    }
    if (kids.length < 2 && !(kids.length === 1 && typeof kids[0] !== "string")) continue;
    if (cap) out.push({ cap0, node: { n: cap, kids } });
    else out.push(...kids.map((k) => ({ cap0, node: k })));
  }
  // 교재 키워드 — 앞의 [두음] 표시는 떼고, 「구성요소들 전부」 같은 교재 메모와 표에서 이미 나온 말은 뺀다
  if ("키워드" in fix) {
    const want = fix["키워드"];
    if (want?.length) out.push({ cap0: "키워드", node: { n: "키워드", kids: want } });
  } else {
    const keys = take(
      (s.keywords ?? []).map((k) => k.replace(/^\[[^\]]+\]\s*(?=\S)/, "")).filter((k) => !/전부$|명칭$/.test(k.trim())),
      12,
      new Set(inTables),
      30,
    );
    if (keys.length) out.push({ cap0: "키워드", node: { n: "키워드", kids: keys } });
  }
  return out;
}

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
