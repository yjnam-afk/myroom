"use client";

import { useSessionState } from "@/lib/useSessionState";
import Link from "next/link";
import { memoryTables } from "@/data/memoryTables";
import { DOMAINS, sortDomains } from "@/lib/domains";
import { childLinks, parentLink } from "@/data/topicParents";
import { LEVEL_MAPS, chipKey, chipTopic } from "@/data/levelMaps";
import LevelMatrix from "./LevelMatrix";
import { explainHref as topicHref, commuteHref } from "@/lib/links";
import { ALL_MAP_TOPICS, type InnerNode, type MapTopic, TOPICS_BY_CAT, type TopicStat, innerOf, linksOf } from "./mapData";
import { TableCard } from "./TablesView";
import MemoBox, { type ExamMemo } from "./MemoBox";
import topicFlow from "@/data/topicFlow.json";
import { TOPIC_TREE } from "@/data/topicTree";
import topicDueum from "@/data/topicDueum.json";
import dueumItems from "@/data/dueumItems.json";

/**
 * 공부 순서 플로우 — NS 「141회 대비 핵심토픽 플로우」(2026-12-06 "지도에 넣어").
 * 영역 번호 · 단계(1단계 기반 이론 …) · 영역마다 개념도 그림과 두음 · 토픽마다 핵심 키워드. PDF 를 받은 과목: 인공지능 · 확률통계(2026-12-06) · 데이터베이스 · 경영전략(2026-12-13).
 */
/** 개념도(그림이 없는 과목) — 줄마다 상자, 줄 사이 화살표 말. 상자 = 제목 + 교재 말 부제 + 담은 토픽 */
type ChartBox = { t: string; s?: string; topics: string[] };
type Chart = { title: string; rows: { arrow?: string; boxes: ChartBox[] }[] };
type FlowArea = { no: number; title: string; diagram: string; chart?: Chart; dueum: string[]; core: string[] };
type Flow = { stages: { name: string; areas: string[] }[]; areas: Record<string, FlowArea>; keys: Record<string, string> };
const FLOW = topicFlow as unknown as Record<string, Flow>;
/** 교재 두음(표 이름·키워드의 [두음]) — 토픽 제목 → 「[두음] 무엇의」. 플로우 PDF 가 없는 과목은 영역마다 이것을 모아 보인다 */
const DUEUM = topicDueum as Record<string, string[]>;
/** 플로우 PDF 가 없는 과목 — 지도 영역 차례를 그대로 공부 순서로, 두음은 교재에서 모은다(개념도 그림은 없다) */
function autoFlow(code: string): Flow | undefined {
  const tree = TOPIC_TREE[code];
  if (!tree?.length) return undefined;
  const areas: Record<string, FlowArea> = {};
  tree.forEach((a, i) => {
    const titles: string[] = [];
    const walk = (it: string | { t: string; kids?: unknown[] }) => {
      if (typeof it === "string") titles.push(it);
      else {
        titles.push(it.t);
        for (const k of (it.kids ?? []) as { t: string; kids?: unknown[] }[]) walk(k);
      }
    };
    for (const g of a.groups) for (const it of g.items) walk(it as string | { t: string; kids?: unknown[] });
    areas[a.name] = { no: i + 1, title: a.name, diagram: "", dueum: titles.flatMap((t) => DUEUM[t] ?? []), core: [] };
  });
  return { stages: [{ name: "", areas: tree.map((a) => a.name) }], areas, keys: {} };
}
/** 두음 → 그 두음이 줄인 교재 항목(두음이 달린 표의 이름 칸 · 앞뒤 키워드) */
const DUEUM_ITEMS = dueumItems as Record<string, { items: string[]; from: string; where: string }>;
const dueumKey = (d: string) => d.replace(/[\s[\]()]/g, "");
const cleanKw = (k: string) => k.replace(/\*\*/g, "").replace(/\s*\n\s*/g, " ").trim();

/** 영역 칸 맨 위 펼침 — 개념도 · 두음(+나열) · 핵심 키워드 · 이 영역 토픽 전부의 교재 키워드 */
function AreaPanel({ fa, pdf, topics, onPick }: { fa: FlowArea; pdf: boolean; topics: MapTopic[]; onPick: (title: string) => void }) {
  const hasPic = !!fa.diagram || !!fa.chart;
  return (
    <div className={`mt-2 grid gap-3 ${hasPic ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}`}>
      {fa.diagram ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fa.diagram} alt={`${fa.title} 개념도`} loading="lazy" className="w-full rounded-lg border border-slate-200" />
      ) : fa.chart ? (
        <FlowChart chart={fa.chart} onPick={onPick} />
      ) : null}
      <div className="min-w-0 space-y-2.5 text-[12px] leading-relaxed">
        {fa.dueum.length > 0 && (
          <div>
            <p className="mb-0.5 text-[11px] font-bold text-slate-500">두음 암기</p>
            <ul className="space-y-1">
              {fa.dueum.map((d) => {
                const m = d.match(/^(\[[^\]]+\])\s*(.*)$/);
                const it = m ? DUEUM_ITEMS[dueumKey(m[1])] : undefined;
                return (
                  <li key={d}>
                    <b className="text-rose-600">{m?.[1] ?? d}</b> {m?.[2]}
                    {it && <span className="block pl-2 text-[11px] text-slate-500">= {it.items.join(" · ")}</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {fa.core.length > 0 && (
          <div>
            <p className="mb-0.5 text-[11px] font-bold text-slate-500">핵심 키워드</p>
            <ul className="space-y-0.5 text-slate-700">
              {fa.core.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        )}
        {topics.length > 0 && (
          <div>
            <p className="mb-0.5 text-[11px] font-bold text-slate-500">토픽별 키워드 <span className="font-normal text-slate-400">· 이 영역 교재 토픽 {topics.length}개 전부</span></p>
            <ul className="space-y-0.5">
              {topics.map((t) => (
                <li key={t.title}>
                  <button onClick={() => onPick(t.title)} className="font-semibold text-slate-800 underline-offset-2 hover:underline">
                    {short(t.title)}
                  </button>
                  <span className="text-slate-600"> — {(t.sub?.keywords ?? []).map(cleanKw).filter(Boolean).join(" · ") || t.sub?.defShort}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-[10px] text-slate-400">
          {pdf ? "개념도·두음·핵심 키워드: NS 141회 대비 핵심토픽 플로우 · " : fa.chart ? "개념도: 영역 토픽을 잇는 학습 길잡이(상자 부제는 교재 말) · " : ""}두음 나열·토픽별 키워드: 교재
        </p>
      </div>
    </div>
  );
}

/** 개념도 그리기 — PDF 개념도 꼴(줄마다 상자, 줄 사이 ⬇ 화살표 말). 상자를 누르면 그 토픽을 고른다 */
function FlowChart({ chart, onPick }: { chart: Chart; onPick: (title: string) => void }) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3">
      <p className="mb-2 text-[11px] font-bold text-brand-700">{chart.title}</p>
      <div className="space-y-1">
        {chart.rows.map((r, i) => (
          <div key={i}>
            {r.arrow && <p className="py-0.5 text-center text-[11px] text-slate-500">⬇ {r.arrow}</p>}
            <div className="flex flex-wrap gap-1.5">
              {r.boxes.map((b, j) => (
                <button
                  key={j}
                  onClick={() => b.topics[0] && onPick(b.topics[0])}
                  title={b.topics.join("\n")}
                  className="min-w-[7rem] flex-1 rounded-md border border-slate-700 bg-slate-50 px-2 py-1 text-center leading-tight hover:bg-brand-50"
                >
                  <span className="block text-[12px] font-bold text-slate-900">{b.t}</span>
                  {b.s && <span className="block text-[11px] text-rose-600">{b.s}</span>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 교재 토픽 머리 이름(괄호 앞, 띄어쓰기 없이) → 토픽 — 표 속 이름이 따로 있는 토픽인지 볼 때 */
const headKey = (s: string) => s.replace(/\s*[(（].*$/, "").toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
const TOPIC_BY_HEAD = (() => {
  const m = new Map<string, MapTopic>();
  for (const { t } of ALL_MAP_TOPICS) {
    if (!t.sub) continue;
    const k = headKey(t.title);
    if (k.length >= 2 && !m.has(k)) m.set(k, t);
  }
  return m;
})();
/** 모든 과목의 플로우 키워드 — 전체 지도에서도 같은 글자를 쓴다 */
const FLOW_KEYS: Record<string, string> = Object.assign({}, ...Object.values(FLOW).map((f) => f.keys));
const circled = (n: number) => String.fromCharCode(0x2460 + n - 1);
/** 칩 아래 핵심 키워드 — 플로우에 있으면 그것, 없으면 교재 키워드 앞 2개(두음 표시를 떼고 짧은 것만) */
function kw2(t: MapTopic, examKeys: Record<string, string[]>): string {
  const f = FLOW_KEYS[t.title];
  if (f) return f;
  const src = t.sub?.keywords ?? examKeys[t.title] ?? [];
  const ks = src
    .map((k) => k.replace(/\*\*/g, "").replace(/^\[[^\]]+\]\s*/, "").replace(/\s*\n\s*/g, " ").trim())
    // 차례 번호·교재 메모 꼴(「①생성【Job】」「…전부」)은 키워드가 아니다
    .filter((k) => k.length >= 2 && k.length <= 14 && !/전부$|명칭$/.test(k) && !/^[①-⑳\d]|[【】→=:]/.test(k));
  return ks.slice(0, 2).join(" · ");
}
import { EXAM_CHIP, PRI_CHIP, HEAT_STEPS, hits, heatCls, short, BRANCH, flatSubs, REL_MARK, areasOf, groupsIn, Twigs, type Area } from "./mapBits";

/** 교재 표 속 이름(잎)에 딸린 하위 토픽 — 잎 이름 → 하위 토픽들 */
type Hang = { by: Map<string, MapTopic[]>; color: string; depth: number };

export function MapView({
  query,
  stats,
  chipHits,
  examKeys,
  examMemo,
}: {
  query: string;
  stats: Record<string, TopicStat>;
  chipHits: Record<string, number>;
  examKeys: Record<string, string[]>;
  examMemo: Record<string, ExamMemo>;
}) {
  const doms = sortDomains(Object.keys(TOPICS_BY_CAT).filter((c) => TOPICS_BY_CAT[c].length > 0));
  const cats = ["전체", ...doms];
  const [cat, setCat] = useSessionState("map:cat", "전체");
  // 「정의·키워드」 보기 — 토픽 칩 아래에 교재 정의 한 줄을 함께 보인다. 2026-11-29 까지 이 자리는 「🧩 답안 틀」(칩 색 = 개념도 그룹 · 돌려막기 묶음)이었다
  // ("토픽지도에서 답안틀보다 정의나 암기해야하는 키워드 나오는 게 어때?" · "답안틀 수정"). 답안 틀은 토픽 설명 화면의 답안지 템플릿 아래 카드로만 남았다
  const [rawMode, setMode] = useSessionState<"priority" | "heat" | "memo" | "frame">("map:mode", "priority");
  const mode = rawMode === "frame" ? "memo" : rawMode;
  const [sel, setSel] = useSessionState<string | null>("map:sel", null);
  const [showTables, setShowTables] = useSessionState("map:tables", false);
  // 토픽 안 갈래(교재 표의 종류·구성)를 지도에 펼쳐 둘지 — 접으면 서브 토픽 칩만 남는다
  const [showInner, setShowInner] = useSessionState("map:inner", true);
  // 교재 밖 토픽(기출·모의고사에 나오지만 교재에 없는 주제)을 지도에 함께 보일지
  const [showExam, setShowExam] = useSessionState("map:exam", true);
  // 펼친 가지 — 과목 지도는 영역을 다 편 채로, 전체 지도는 과목만 보이게 시작한다
  const [open, setOpen] = useSessionState<Set<string>>("map:open", new Set());
  const [closed, setClosed] = useSessionState<Set<string>>("map:closed", new Set());
  // 과목 지도 아래 단계 — 레벨 맵(행 × 관점 매트릭스) 몇 번째 장을 보는지. null = 토픽 가지
  const [lv, setLv] = useSessionState<number | null>("map:lv", null);
  // 칩 아래 핵심 키워드 2개 보이기 · 펼친 영역 개념도·두음
  const [showKw, setShowKw] = useSessionState("map:kw", true);
  const [flowOpen, setFlowOpen] = useSessionState<Set<string>>("map:flowOpen", new Set());

  const overview = cat === "전체";
  const code = DOMAINS.find((d) => d.label === cat)?.code ?? "";
  const lmaps = LEVEL_MAPS[code] ?? [];
  const lmap = lv != null ? lmaps[lv] : undefined;
  const flow = overview ? undefined : FLOW[code] ?? autoFlow(code);
  // NS PDF 플로우(개념도 그림이 있는 과목 — 인공지능·확률통계·데이터베이스·경영전략)인가. 나머지 과목의 플로우는 교재 말로 만든 학습 길잡이다
  const pdfFlow = Object.values(FLOW[code]?.areas ?? {}).some((x) => !!x.diagram);
  /** 영역 이름 → 플로우 단계 이름(그 단계의 첫 영역에만) */
  const stageStart = new Map<string, string>();
  for (const st of flow?.stages ?? []) if (st.name && st.areas[0]) stageStart.set(st.areas[0], st.name);
  /** 영역 안 분류가 플로우의 몇 단계인가(교재 밖 토픽만 있는 분류는 번호 없음) */
  const stageNo = (area: string, group: string) => {
    const i = TOPIC_TREE[code]?.find((x) => x.name === area)?.groups.findIndex((g) => g.name === group) ?? -1;
    return i >= 0 ? i + 1 : 0;
  };
  const byCat = (c: string) => (showExam ? TOPICS_BY_CAT[c] ?? [] : (TOPICS_BY_CAT[c] ?? []).filter((t) => !t.exam));
  const list = overview ? doms.flatMap(byCat) : byCat(cat);
  const selected = sel ? ALL_MAP_TOPICS.find((x) => x.t.title === sel)?.t : undefined;
  const linked = new Set(selected ? linksOf(selected.title) : []);
  const match = (t: MapTopic) =>
    !!query && (t.title.toLowerCase().includes(query) || t.summary.toLowerCase().includes(query));
  // 전체 지도 — 과목 가지는 접힌 채 시작(누르면 영역), 영역은 누르면 토픽. 과목 지도 — 영역이 다 펴져 있다.
  const isOpen = (key: string, byDefault: boolean) =>
    (query && key.includes("::") ? true : false) || (byDefault ? !closed.has(key) : open.has(key));
  const toggle = (key: string, byDefault: boolean) => {
    const set = byDefault ? closed : open;
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    (byDefault ? setClosed : setOpen)(next);
  };
  const go = (c: string) => {
    setCat(c);
    setLv(null);
    setSel(null);
    setShowTables(false);
    setOpen(new Set());
    setClosed(new Set());
  };
  const pick = (t: MapTopic) => {
    setSel(sel === t.title ? null : t.title);
    setShowTables(false);
  };

  const pri = { 상: 0, 중: 0, 하: 0 } as Record<string, number>;
  for (const t of list) if (t.priority) pri[t.priority]++;
  const noAns = list.filter((t) => t.sub && !stats[t.title]?.ans && !stats[t.title]?.com).length;
  const asked = list.filter((t) => (stats[t.title]?.past ?? 0) > 0).length;
  const nExam = list.filter((t) => t.exam).length;
  const st = selected ? stats[selected.title] : undefined;
  const matchCount = query ? list.filter(match).length : 0;
  // 종속 관계 — 같은 지도에 상위 토픽이 있으면 하위 토픽은 상위 아래로 묶는다(영역이 달라도)
  const inList = new Set(list.map((t) => t.title));
  const upHere = (t: MapTopic) => {
    // 교재 밖 토픽은 자료에 적힌 상위 토픽 아래로
    if (t.under) return inList.has(t.under.parent) ? { child: t.title, parent: t.under.parent, rel: t.under.rel as "종류", why: "교재 밖 · 기출·모의 출제" } : undefined;
    const p = parentLink(t.title);
    return p && p.parent !== t.title && inList.has(p.parent) ? p : undefined;
  };
  const kidsOf = (title: string) => list.filter((t) => upHere(t)?.parent === title);

  const Chip = ({ t }: { t: MapTopic }) => {
    const s = stats[t.title];
    const up = upHere(t);
    // 교재 밖 토픽의 숫자는 조사 때 묶인 문항 수 — 이름 열쇠로 다시 세면 넓은 이름이 딴 문항까지 센다
    const n = t.exam ? (mode === "heat" ? t.exam.past : t.exam.n) : mode === "heat" ? s?.past ?? 0 : hits(s);
    const color = mode === "heat" ? heatCls(n) : t.exam ? EXAM_CHIP : PRI_CHIP[t.priority ?? "하"] ?? PRI_CHIP.하;
    const isSel = sel === t.title;
    const kw = showKw && !t.go ? kw2(t, examKeys) : "";
    return (
      <button
        onClick={() => pick(t)}
        title={`${t.title}${t.exam ? `\n교재 밖 토픽 — 기출 ${t.exam.past} · 전체 ${t.exam.n}문항${t.exam.legacy ? " · 예전 토픽 화면 있음" : ""}` : ""}${up ? `\n${up.rel} ← ${short(up.parent)}: ${up.why}` : ""}${t.summary ? `\n${t.summary}` : ""}`}
        className={`${kw ? "rounded-xl" : "rounded-full"} border text-left leading-tight transition hover:shadow ${t.exam ? "px-2 py-0.5 text-[11.5px]" : "px-2.5 py-1 text-[12.5px]"} ${color} ${
          t.sub ? "" : "border-dashed"
        } ${t.priority === "상" ? "font-semibold" : ""} ${
          isSel
            ? "ring-2 ring-brand-600 ring-offset-1"
            : linked.has(t.title)
              ? "ring-2 ring-indigo-400"
              : match(t)
                ? "ring-2 ring-yellow-400"
                : ""
        }`}
      >
        {up && <span className="mr-0.5 text-[10px] opacity-60">{REL_MARK[up.rel]}</span>}
        {short(t.title)}
        {n > 0 && <sup className="ml-0.5 text-[9px] opacity-70">{n}</sup>}
        {(t.sub || t.exam) && !s?.ans && !s?.com && <span className="ml-0.5 text-[9px] opacity-60">○</span>}
        {!!s?.mine && <span className="ml-0.5 text-[10px]" title="내가 정리한 토픽">📝</span>}
        {kw && <span className="block text-[10px] font-normal leading-snug text-rose-600">{kw}</span>}
      </button>
    );
  };

  // 상위 토픽 + 그 아래 하위 토픽(오른쪽 세로줄 안) — 하위가 또 하위를 가질 수 있다(최대 4단)
  const Family = ({ t, color, depth = 0 }: { t: MapTopic; color: string; depth?: number }) => {
    const kids = depth < 4 ? kidsOf(t.title) : [];
    // 토픽 안 갈래 — 교재 표의 종류·구성(topicInner)과 서브 토픽(subTopics). 갈래를 접으면 서브 토픽만 남는다
    // 교재 밖 토픽은 해설집·답안에서 옮긴 정리의 키워드를 잎으로 단다(서버가 넘겨 준 examKeys)
    const inner: InnerNode[] = t.exam ? (examKeys[t.title] ?? []).map((k) => ({ name: k, kids: [] })) : innerOf(t.title);
    const nodes = showInner ? inner : flatSubs(inner);
    // 「정의·키워드」 보기 — 칩 바로 아래 정의 한 줄(교재 그대로, 두 개념이면 개념마다. 교재 밖 토픽은 옮긴 정리·기필반 카드의 정의)
    const defs: string[] =
      mode !== "memo"
        ? []
        : t.sub
          ? t.sub.defPair?.length
            ? t.sub.defPair.map((d) => `${d.name} — ${d.def}`)
            : [(t.sub.defShort || t.sub.definition).replace(/\*\*/g, "")]
          : examMemo[t.title]
            ? [examMemo[t.title].d.replace(/\s*\n\s*/g, " ")]
            : [];
    if (!kids.length && !nodes.length && !defs.length) return <Chip t={t} />;
    // 교재 표 속 이름에 딸린 하위 토픽(topicTree 의 at)은 그 잎 바로 아래에 그린다 — 「진화 학습」 › 유전 알고리즘. 갈래를 접어 그 잎이 안 보이면 예전처럼 아래에
    const leafNames = new Set<string>();
    const collect = (ns: InnerNode[]) => ns.forEach((n) => (leafNames.add(n.name), collect(n.kids)));
    collect(nodes);
    const by = new Map<string, MapTopic[]>();
    const rest: MapTopic[] = [];
    for (const k of kids) {
      const at = upHere(k)?.at;
      if (at && leafNames.has(at)) by.set(at, [...(by.get(at) ?? []), k]);
      else rest.push(k);
    }
    const hang: Hang = { by, color, depth };
    // 하위 토픽은 상위 칩 아래 들여쓴 줄에 — 옆으로 붙이면 깊어질수록 칸이 좁아져 글자가 세로로 섰다
    return (
      <div className="w-full min-w-0">
        <Chip t={t} />
        <div className="ml-3 mt-1 flex min-w-0 flex-wrap items-center gap-1.5 border-l-2 pb-0.5 pl-3" style={{ borderColor: color }}>
          {defs.map((d) => (
            <p key={d} className="w-full text-[12px] leading-5 text-slate-800 [overflow-wrap:anywhere]">
              <span className="mr-1 rounded bg-brand-100 px-1 py-px text-[10px] font-bold text-brand-800">정의</span>
              {d.length > 150 ? d.slice(0, 150) + "…" : d}
            </p>
          ))}
          {nodes.map((n, i) => (
            <Branch key={`${n.name}-${i}`} node={n} parent={t.title} hang={hang} />
          ))}
          {rest.map((k) => (
            <Family key={k.title} t={k} color={color} depth={depth + 1} />
          ))}
        </div>
      </div>
    );
  };

  // 갈래 한 마디 — 서브 토픽이면 그 화면으로 가는 칩, 아니면 교재 표 속 이름(글자만)
  const Leaf = ({ node, parent, head }: { node: InnerNode; parent: string; head?: boolean }) => {
    if (node.sub) {
      const s = stats[node.sub.name];
      const n = mode === "heat" ? s?.past ?? 0 : hits(s);
      return (
        <Link
          href={topicHref(node.sub.name)}
          title={`교재 속 서브 토픽 — ${short(parent)} 표 안의 개념${s ? `\n기출 ${s.past} · NS ${s.ns} · 모의 ${s.mock}` : ""}`}
          className="rounded-full border border-dashed border-teal-400 bg-teal-50 px-2 py-0.5 text-[11.5px] leading-tight text-teal-900 hover:bg-teal-100"
        >
          🔎 {short(node.sub.name)}
          {n > 0 && <sup className="ml-0.5 text-[9px] opacity-70">{n}</sup>}
        </Link>
      );
    }
    // 표 속 이름이 따로 있는 교재 토픽이면(Diffusion 기술요소의 VAE) 그 토픽으로 가는 단추 — 그 토픽이 이 아래에 딸린 것처럼 보이지 않게
    const other = TOPIC_BY_HEAD.get(headKey(node.name));
    if (other && other.title !== parent && !head)
      return (
        <button
          onClick={() => pick(other)}
          title={`${short(parent)} 표에 나오는 이름 — 따로 있는 토픽 「${short(other.title)}」(${other.area}). 누르면 그 토픽`}
          className="max-w-full rounded-md border border-dashed border-indigo-300 bg-indigo-50 px-1.5 py-0.5 text-[11px] leading-tight text-indigo-800 [overflow-wrap:anywhere] hover:bg-indigo-100"
        >
          {node.name} <span className="text-[10px] text-indigo-500">↗ 토픽</span>
        </button>
      );
    return (
      <span
        title={`교재 표 속 갈래 — ${short(parent)}`}
        className={`max-w-full rounded-md border px-1.5 py-0.5 text-[11px] leading-tight [overflow-wrap:anywhere] ${
          head ? "border-slate-300 bg-white font-semibold text-slate-700" : "border-slate-200 bg-slate-50 text-slate-600"
        }`}
      >
        {node.name}
      </span>
    );
  };
  // 잎 + 그 이름에 딸린 하위 토픽(있을 때만) — 잎 아래 세로줄 안에 하위 토픽 칩과 그 갈래를 그린다
  const LeafPlus = ({ node, parent, hang }: { node: InnerNode; parent: string; hang?: Hang }) => {
    const ks = hang?.by.get(node.name);
    if (!hang || !ks?.length) return <Leaf node={node} parent={parent} />;
    return (
      <div className="w-full min-w-0">
        <Leaf node={node} parent={parent} head />
        <div className="ml-2 mt-1 flex min-w-0 flex-wrap items-center gap-1.5 border-l-2 pb-0.5 pl-2" style={{ borderColor: hang.color }}>
          {ks.map((k) => (
            <Family key={k.title} t={k} color={hang.color} depth={hang.depth + 1} />
          ))}
        </div>
      </div>
    );
  };
  // 갈래 가지 — 잎만 달린 가지는 한 줄(가지 › 잎 잎 잎), 가지가 또 달리면 세로줄 안에 내려 쓴다
  const Branch = ({ node, parent, hang }: { node: InnerNode; parent: string; hang?: Hang }) => {
    if (!node.kids.length) return <LeafPlus node={node} parent={parent} hang={hang} />;
    if (node.kids.some((k) => k.kids.length))
      return (
        <div className="w-full min-w-0">
          <Leaf node={node} parent={parent} head />
          <div className="ml-2 mt-1 flex min-w-0 flex-wrap items-center gap-1 border-l border-slate-200 pl-2">
            {node.kids.map((k, i) => (
              <Branch key={`${k.name}-${i}`} node={k} parent={parent} hang={hang} />
            ))}
          </div>
        </div>
      );
    return (
      <div className="flex w-full min-w-0 flex-wrap items-start gap-1 sm:flex-nowrap">
        <span className="flex max-w-full shrink-0 items-center gap-1 sm:max-w-[45%]">
          <Leaf node={node} parent={parent} head />
          <span className="text-[10px] text-slate-400">›</span>
        </span>
        {/* 넓은 화면은 잎이 가지 이름 오른쪽 칸 안에서 줄을 바꾼다. 좁은 화면은 칸을 풀어 가지 이름과 한 흐름으로 */}
        <div className="contents min-w-0 flex-1 flex-wrap items-center gap-1 sm:flex">
          {node.kids.map((k, i) => (
            <LeafPlus key={`${k.name}-${i}`} node={k} parent={parent} hang={hang} />
          ))}
        </div>
      </div>
    );
  };

  // 영역 가지 하나 — [영역] ── 토픽 칩 묶음
  const AreaRow = ({ a, color, dom }: { a: Area; color: string; dom: string }) => {
    const key = `${dom}::${a.name}`;
    const o = isOpen(key, !overview);
    const hit = query ? a.items.filter(match).length : 0;
    if (query && !hit) return null;
    const top = a.items.filter((t) => t.priority === "상").length;
    const fa = flow?.areas[a.name];
    const fOpen = flowOpen.has(key);
    return (
      <div className="flex min-w-0 flex-col" data-jump={overview ? undefined : a.name}>
        {stageStart.has(a.name) && (
          <span className="mb-1 mt-1 w-fit rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">{stageStart.get(a.name)}</span>
        )}
        <button
          onClick={() => toggle(key, !overview)}
          className="flex w-full shrink-0 items-center justify-between gap-1 rounded-lg border-2 bg-white px-2.5 py-1 text-left text-[12.5px] font-bold sm:w-56"
          style={{ borderColor: color, color }}
        >
          <span className="truncate">
            {fa ? `${circled(fa.no)} ` : ""}
            {a.name}
          </span>
          <span className="shrink-0 text-[10px] font-normal text-slate-400">
            {a.items.length}
            {top ? <span className="text-rose-500"> ·상{top}</span> : null} {o ? "▾" : "▸"}
          </span>
        </button>
        {o && (
          <>
            <span className="ml-4 h-2 w-0.5" style={{ background: color }} />
            <div
              className="ml-4 flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl border border-dashed px-2 py-1.5"
              style={{ borderColor: color }}
            >
              {fa && (
                <div className="border-b border-dashed border-slate-100 pb-1.5">
                  <button
                    onClick={() => {
                      const n = new Set(flowOpen);
                      if (n.has(key)) n.delete(key);
                      else n.add(key);
                      setFlowOpen(n);
                    }}
                    className="rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                    style={{ borderColor: color, color }}
                  >
                    🖼 개념도 · 두음 · 키워드 {fOpen ? "▾" : "▸"}
                  </button>
                  {fOpen && (
                    <AreaPanel
                      fa={fa}
                      pdf={pdfFlow}
                      topics={a.items.filter((t) => t.sub)}
                      onPick={(title) => {
                        const t = ALL_MAP_TOPICS.find((x) => x.t.title === title)?.t;
                        if (t) pick(t);
                      }}
                    />
                  )}
                </div>
              )}
              {groupsIn(a.items).map((g) => (
                <div
                  key={g.name || "-"}
                  className="flex w-full min-w-0 flex-col gap-1 border-b border-dashed border-slate-100 pb-1.5 last:border-0 last:pb-0 sm:flex-row sm:items-start"
                >
                  {/* 분류 — 영역 아래 2단계. 왼쪽 칸에 이름, 오른쪽에 그 분류의 토픽 */}
                  {g.name && (
                    <span
                      className="mt-0.5 w-fit shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-bold sm:w-28"
                      style={{ color, background: `${color}14` }}
                    >
                      {pdfFlow && stageNo(a.name, g.name) ? `${stageNo(a.name, g.name)}단계 · ` : ""}
                      {g.name}
                    </span>
                  )}
                  <div className="flex min-w-0 flex-1 flex-wrap items-start gap-1.5">
                    {g.items.map((t) => {
                      const up = upHere(t);
                      if (!up) return <Family key={t.title} t={t} color={color} />;
                      // 상위가 같은 영역이면 그 아래에만 그린다. 다른 영역이면(두 과목에 실린 토픽) 자리표만 남긴다
                      if (a.items.some((x) => x.title === up.parent)) return null;
                      return (
                        <button
                          key={t.title}
                          onClick={() => pick(t)}
                          title={`${up.rel} · ${up.why}`}
                          className="rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-[11.5px] leading-tight text-slate-500 hover:bg-slate-50"
                        >
                          {short(t.title)} <span className="text-slate-400">↑ {short(up.parent)} 아래</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {cats.map((c) => {
          const active = c === cat;
          return (
            <button
              key={c}
              onClick={() => go(c)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-brand-300"
              }`}
            >
              {c}{" "}
              <span className={active ? "text-brand-100" : "text-slate-400"}>
                {c === "전체" ? doms.reduce((n, d) => n + byCat(d).length, 0) : byCat(c).length}
              </span>
            </button>
          );
        })}
      </div>

      {/* 공부 순서 — 플로우가 있는 과목만(인공지능 · 확률통계). 영역을 누르면 그 자리로 */}
      {flow && lv == null && (
        <div className="mb-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="mb-1.5 text-[11px] font-bold text-slate-500">
            📚 공부 순서 <span className="font-normal text-slate-400">· {pdfFlow ? "NS 141회 대비 핵심토픽 플로우" : "토픽 지도 영역 차례 · 단계 묶음은 학습 길잡이"}</span>
          </p>
          <div className="space-y-1.5">
            {flow.stages.map((st) => (
              <div key={st.name || "-"} className="flex flex-col gap-1 sm:flex-row sm:items-center">
                {st.name && <span className="w-fit shrink-0 rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white sm:w-36">{st.name}</span>}
                <div className="flex flex-wrap items-center gap-1">
                  {st.areas.map((an, i) => (
                    <span key={an} className="inline-flex items-center gap-1">
                      {i > 0 && <span className="text-[11px] text-brand-600">➜</span>}
                      <button
                        onClick={() => document.querySelector(`[data-jump="${CSS.escape(an)}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" })}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[12px] font-semibold text-slate-800 hover:border-brand-400"
                      >
                        {circled(flow.areas[an]?.no ?? 0)} {an}
                        <span className="ml-1 text-[10px] font-normal text-slate-400">{list.filter((t) => t.area === an && !t.exam).length}</span>
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 요약 + 색 기준 + 펼치기 */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
        <p className="text-xs text-slate-600">
          <b className="text-slate-900">{overview ? "전체 도메인" : cat}</b> · 토픽 {list.length}
          {nExam > 0 && <span className="text-amber-700"> (교재 {list.length - nExam} + 교재 밖 {nExam})</span>}
          <span className="mx-1.5 text-slate-300">|</span>
          <span className="text-rose-700">상 {pri.상}</span> · <span className="text-sky-700">중 {pri.중}</span> · 하 {pri.하}
          <span className="mx-1.5 text-slate-300">|</span>
          기술사 기출 토픽 {asked} · 답안 없는 토픽 {noAns}
          {query && <b className="ml-1.5 text-amber-700">· 찾은 토픽 {matchCount}</b>}
        </p>
        <div className="flex flex-wrap items-center gap-1.5 [&_button]:whitespace-nowrap">
          {!overview && (
            <button
              onClick={() => setClosed(closed.size ? new Set() : new Set(areasOf(list).map((a) => `${cat}::${a.name}`)))}
              className="rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-500"
            >
              {closed.size ? "모두 펼치기" : "모두 접기"}
            </button>
          )}
          {lv == null && (
            <button
              onClick={() => setShowExam(!showExam)}
              title="기출·모의고사에 나오지만 교재에 쪽이 없는 주제를 지도에 함께 보인다"
              className={`rounded-md border px-2 py-1 text-[11px] ${showExam ? "border-amber-500 bg-amber-500 text-white" : "border-slate-200 text-slate-500"}`}
            >
              📜 교재 밖 토픽 {showExam ? "감추기" : "보이기"}
            </button>
          )}
          {!overview && lv == null && (
            <button
              onClick={() => setShowInner(!showInner)}
              title="토픽 아래에 교재 표의 종류·구성을 펼쳐 보인다"
              className={`rounded-md border px-2 py-1 text-[11px] ${showInner ? "border-slate-700 bg-slate-700 text-white" : "border-slate-200 text-slate-500"}`}
            >
              🌿 갈래 {showInner ? "접기" : "펴기"}
            </button>
          )}
          {lv == null && (
            <button
              onClick={() => setShowKw(!showKw)}
              title="토픽 칩 아래에 핵심 키워드 2개를 보인다(인공지능·확률통계는 NS 플로우, 나머지는 교재 키워드 앞 2개)"
              className={`rounded-md border px-2 py-1 text-[11px] ${showKw ? "border-rose-600 bg-rose-600 text-white" : "border-slate-200 text-slate-500"}`}
            >
              🔑 키워드 {showKw ? "감추기" : "보이기"}
            </button>
          )}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
            {[
              { k: "priority" as const, label: "중요도" },
              { k: "heat" as const, label: "출제 빈도" },
              { k: "memo" as const, label: "✍️ 정의·키워드" },
            ].map((m) => (
              <button
                key={m.k}
                onClick={() => setMode(m.k)}
                className={`rounded-md px-2.5 py-1 font-semibold ${mode === m.k ? "bg-white text-brand-600 shadow-sm" : "text-slate-500"}`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 범례 */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
        {mode === "priority" || mode === "memo" ? (
          <>
            <span className={`rounded-full border px-2 py-0.5 ${PRI_CHIP.상}`}>상 ★★★</span>
            <span className={`rounded-full border px-2 py-0.5 ${PRI_CHIP.중}`}>중 ★★</span>
            <span className={`rounded-full border px-2 py-0.5 ${PRI_CHIP.하}`}>하 ★</span>
          </>
        ) : (
          HEAT_STEPS.map((h) => (
            <span key={h.label} className={`rounded-full border px-2 py-0.5 ${h.cls}`}>
              {h.label}
            </span>
          ))
        )}
        <span className="ml-1">
          {overview
            ? `· 영역 칩 숫자 = 토픽 수 · 색 = ${mode === "heat" ? "토픽당 평균 기출" : "상 토픽 3개 이상 상 / 1개 이상 중"} · 영역을 누르면 그 과목 지도`
            : mode === "memo"
              ? "· 토픽마다 정의 한 줄(교재 그대로)과 그 아래 표 항목·키워드 · 토픽을 누르면 외울 것 전체가 나옵니다 · 노란 점선 칩 = 교재 밖 토픽(해설집·모범답안에서 옮긴 정의)"
              : `· 숫자 = ${mode === "heat" ? "기술사 기출 횟수" : "출제 횟수(기출·NS·모의)"} · ○ = 모범답안·해설 없음 · 점선 = 교재 정리 전 · 세로줄 안 = 하위 토픽(⊂ 종류 ◇ 구성·기법 ⚠ 문제·해결 ↗ 확장·발전) · 🔎 = 교재 표 속 서브 토픽 · 회색 글자 = 교재 표 속 갈래(가지 › 잎) · 노란 작은 칩 = 교재 밖 토픽(기출·모의고사에만 나옴)`}
        </span>
      </div>

      {/* 과목 지도 → 레벨 맵(토픽 아래 키워드 단계) */}
      {!overview && lmaps.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setLv(null)}
            className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold ${lv == null ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600"}`}
          >
            🌳 토픽 가지
          </button>
          <span className="text-[11px] text-slate-400">🧩 레벨 맵</span>
          {lmaps.map((m, i) => (
            <button
              key={m.no}
              onClick={() => setLv(i)}
              title={m.sub}
              className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold ${lv === i ? "border-[#7a1f3d] bg-[#7a1f3d] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-[#7a1f3d]"}`}
            >
              <span className="mr-1 opacity-60">{String(m.no).padStart(2, "0")}</span>
              {m.title.replace(/\s*\(.*\)\s*$/, "")}
            </button>
          ))}
        </div>
      )}

      <div className={`grid gap-4 ${lmap ? "" : "lg:grid-cols-[minmax(0,1fr)_300px]"}`}>
        {/* 구조도 — 레벨 맵은 넓어서 한 칸을 다 쓰고, 토픽 정보는 아래에서 올라온다 */}
        <div className={`min-w-0 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 ${lmap ? "!p-0 border-0 bg-transparent" : ""}`}>
          {lmap ? (
            <LevelMatrix
              m={lmap}
              course={cat}
              total={lmaps.length}
              hits={(c) => chipHits[`${chipKey(c)}|${chipTopic(c) ?? ""}`] ?? 0}
              sel={sel}
              onPick={(t) => {
                setSel(sel === t ? null : t);
                setShowTables(false);
              }}
            />
          ) : overview ? (
            <Twigs color="#0f172a">
              {doms.map((c, di) => {
                const color = BRANCH[di % BRANCH.length];
                const areas = areasOf(byCat(c));
                const hit = query ? byCat(c).filter(match).length : 0;
                if (query && !hit) return null;
                const top = byCat(c).filter((t) => t.priority === "상").length;
                return (
                  <div key={c} data-jump={c} className="flex min-w-0 flex-col sm:flex-row sm:items-center">
                    <button
                      onClick={() => go(c)}
                      title={`${c} 지도로`}
                      className="flex w-full shrink-0 items-center justify-between gap-1 whitespace-nowrap rounded-xl px-3 py-2 text-left text-[13px] font-bold text-white shadow-sm sm:w-40"
                      style={{ background: color }}
                    >
                      <span>{c}</span>
                      <span className="text-[10px] font-normal opacity-90">
                        {byCat(c).length} · 상{top}
                        {(() => {
                          const n = LEVEL_MAPS[DOMAINS.find((d) => d.label === c)?.code ?? ""]?.length;
                          return n ? ` · 🧩${n}` : "";
                        })()}{" "}
                        ›
                      </span>
                    </button>
                    <span className="ml-4 h-2 w-0.5 sm:ml-0 sm:h-0.5 sm:w-4" style={{ background: color }} />
                    {/* 영역 묶음 — 누르면 그 과목 지도에서 그 영역만 펼친다 */}
                    <div
                      className="ml-4 flex min-w-0 flex-1 flex-wrap gap-1.5 rounded-xl border border-dashed px-2 py-1.5 sm:ml-0"
                      style={{ borderColor: color }}
                    >
                      {areas.map((a) => {
                        const n = query ? a.items.filter(match).length : a.items.length;
                        if (query && !n) return null;
                        const past = a.items.reduce((k, t) => k + (stats[t.title]?.past ?? 0), 0);
                        const atop = a.items.filter((t) => t.priority === "상").length;
                        const cls =
                          mode === "heat"
                            ? heatCls(Math.ceil(past / a.items.length))
                            : PRI_CHIP[atop >= 3 ? "상" : atop >= 1 ? "중" : "하"];
                        return (
                          <button
                            key={a.name}
                            onClick={() => {
                              go(c);
                              // 그 영역만 펴 두고 나머지는 접는다
                              setClosed(new Set(areas.filter((x) => x.name !== a.name).map((x) => `${c}::${x.name}`)));
                            }}
                            className={`rounded-full border px-2.5 py-1 text-[12px] leading-tight hover:shadow ${cls}`}
                          >
                            {a.name}
                            <sup className="ml-0.5 text-[9px] opacity-70">{n}</sup>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </Twigs>
          ) : (
            <div className="flex min-w-0 flex-col">
              {/* 과목 → 영역(가지) → 영역 칸 안에 분류 | 토픽. 영역 이름을 칸 위에 두어 토픽 칩이 가로 폭을 다 쓴다 */}
              <div className="flex w-fit shrink-0 items-center justify-center whitespace-nowrap rounded-2xl bg-slate-900 px-4 py-2 text-sm font-bold text-white shadow">
                {cat}
              </div>
              <span className="ml-4 h-2 w-0.5 bg-slate-900" />
              <div className="ml-4 min-w-0 flex-1">
                <Twigs color="#0f172a" atTop>
                  {areasOf(list).map((a, i) => (
                    <AreaRow key={a.name} a={a} color={BRANCH[i % BRANCH.length]} dom={cat} />
                  ))}
                </Twigs>
              </div>
            </div>
          )}
          {query && matchCount === 0 && <p className="p-4 text-center text-sm text-slate-400">찾은 토픽이 없습니다.</p>}
        </div>

        {/* 고른 토픽 — 넓은 화면은 오른쪽에 붙어 있고, 좁은 화면은 아래에서 올라온다 */}
        <aside
          className={
            lmap
              ? `${selected ? "fixed bottom-0 right-0 z-30 max-h-[60vh] w-full overflow-y-auto rounded-t-2xl shadow-2xl sm:right-4 sm:w-[360px]" : "hidden"} border border-slate-200 bg-white p-4`
              : `${
                  selected ? "fixed inset-x-0 bottom-0 z-30 max-h-[60vh] overflow-y-auto rounded-t-2xl shadow-2xl" : "hidden"
                } border border-slate-200 bg-white p-4 lg:sticky lg:top-20 lg:z-auto lg:block lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:rounded-2xl lg:shadow-sm`
          }
        >
          {!selected ? (
            <p className="text-xs leading-relaxed text-slate-400">
              토픽을 누르면 여기에 정의·출제·답안 수와 이어진 토픽이 나옵니다. 영역 이름을 누르면 가지를 접고 폅니다.
            </p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] text-slate-400">
                  {selected.area}
                  {selected.group && <> › {selected.group}</>}
                  {selected.priority && <> · 중요도 {selected.priority}</>}
                  {selected.level && <> · {selected.level}</>}
                </p>
                <button onClick={() => setSel(null)} className="rounded-md border border-slate-200 px-1.5 text-xs text-slate-500">
                  ✕
                </button>
              </div>
              <h3 className="mt-0.5 font-bold text-slate-900">{selected.title}</h3>
              {(selected.exam || !selected.sub) && (
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  {selected.exam
                    ? `교재 밖 토픽 — 교재에 쪽이 없고 기출·모의고사에 나온 주제입니다(기출 ${selected.exam.past} · 전체 ${selected.exam.n}문항).`
                    : "교재 정리 전 — CONTENTS 에만 있는 토픽"}
                </p>
              )}
              {/* 외울 것(정의·특징·키워드·표 항목) — 2026-11-29 까지는 이 자리에 답안 틀 카드가 있었다 */}
              <MemoBox topic={selected} memo={examMemo[selected.title]} keys={examKeys[selected.title]} />
              <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[11px]">
                {[
                  ["📜 기출", st?.past ?? 0],
                  ["🛡️ NS", st?.ns ?? 0],
                  ["🏁 모의", st?.mock ?? 0],
                  ["✍️ 답안", st?.ans ?? 0],
                  ["📘 해설", st?.com ?? 0],
                  ["📝 내 정리", st?.mine ?? 0],
                ].map(([k, v]) => (
                  <div key={k as string} className="rounded-lg bg-slate-50 px-1 py-1">
                    <div className="text-slate-400">{k}</div>
                    <div className="font-bold text-slate-800">{v}</div>
                  </div>
                ))}
              </div>
              {selected.exam && (
                <Link
                  href={topicHref(selected.title)}
                  className="mt-3 block rounded-lg bg-amber-500 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-amber-600"
                >
                  {selected.exam.legacy ? "예전 토픽 화면 · 출제 문항 →" : "출제 문항 · 답안·해설 보기 →"}
                </Link>
              )}
              {selected.sub && (
                <Link
                  href={topicHref(selected.title)}
                  className="mt-3 block rounded-lg bg-brand-600 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-brand-700"
                >
                  토픽 설명 · 답안지 템플릿 →
                </Link>
              )}
              {selected.sub && code && (
                <Link
                  href={commuteHref(code, selected.title)}
                  className="mt-2 block rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:border-brand-400 hover:text-brand-700"
                >
                  🚇 여기서부터 술술 읽기 →
                </Link>
              )}
              {(() => {
                const up = parentLink(selected.title);
                const downs = childLinks(selected.title);
                if (!up && !downs.length) return null;
                const jump = (title: string) => {
                  const other = ALL_MAP_TOPICS.find((x) => x.t.title === title);
                  if (other && !overview && other.cat !== cat) setCat(other.cat);
                  setSel(title);
                };
                return (
                  <div className="mt-3 space-y-1.5 text-[11px]">
                    {up && (
                      <p>
                        <span className="font-semibold text-slate-500">⬆ 상위 토픽 </span>
                        <button onClick={() => jump(up.parent)} className="rounded-full border border-slate-300 bg-slate-50 px-2 py-0.5 text-slate-700">
                          {short(up.parent)}
                        </button>{" "}
                        <span className="text-slate-400">
                          {REL_MARK[up.rel]} {up.rel} · {up.why}
                        </span>
                      </p>
                    )}
                    {downs.length > 0 && (
                      <div>
                        <span className="font-semibold text-slate-500">⬇ 하위 토픽</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {downs.map((d) => (
                            <button
                              key={d.child}
                              onClick={() => jump(d.child)}
                              title={`${d.rel} · ${d.why}`}
                              className="rounded-full border border-slate-300 bg-slate-50 px-2 py-0.5 text-slate-700"
                            >
                              <span className="mr-0.5 opacity-60">{REL_MARK[d.rel]}</span>
                              {short(d.child)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
              {linked.size > 0 && (
                <div className="mt-3">
                  <p className="text-[11px] font-semibold text-slate-500">🔗 이어진 토픽 (표 안에 서로 나옴)</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {Array.from(linked).map((l) => {
                      const other = ALL_MAP_TOPICS.find((x) => x.t.title === l);
                      const here = overview || other?.cat === cat;
                      return (
                        <button
                          key={l}
                          onClick={() => {
                            if (!here && other) setCat(other.cat);
                            setSel(l);
                          }}
                          className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] text-indigo-700"
                        >
                          {short(l)}
                          {!here && <span className="ml-1 text-indigo-400">↗ {other?.cat}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {selected.sub && (
                <button
                  onClick={() => setShowTables(!showTables)}
                  className="mt-3 text-[11px] font-medium text-slate-500 underline underline-offset-2"
                >
                  {showTables ? "교재 표 접기" : "교재 표 펼치기"}
                </button>
              )}
              {showTables && (
                <div className="mt-2 space-y-3">
                  {memoryTables
                    .filter((m) => m.ref === selected.title)
                    .map((m) => (
                      <TableCard key={m.title} t={m} />
                    ))}
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
