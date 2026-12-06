"use client";

/**
 * 회독 지도 — 회독 진도를 토픽 지도 계층(과목 → 영역 → 분류 → 토픽 → 하위 토픽) 위에 칠한다.
 *
 * 2026-12-06 "회독관리를 토픽지도처럼 마인드맵처럼 하고싶다. 공부는 역시 서로와의 연관성이 필요".
 * 칩 색 = 회독 수(안 함 · 1회 · 2회 · 3회 이상), 빨간 테두리 = 복습일이 지남.
 * 토픽을 누르면 그 토픽과 이어진 토픽(상위·하위, 같은 분류, 사실상 같은 토픽, 같은 문항에 함께 나온 토픽)이
 * 지도에서 도드라지고, 아래 칸에서 이어진 토픽들의 회독 상태를 보며 +1 회독을 한다.
 * 자료는 /api/review-map(빌드 때 만든 정적 JSON)에서 받는다 — 화면 묶음에 자료를 싣지 않는다.
 */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { RMCourse, RMNode } from "@/lib/reviewMap";
import { ReviewItem, getItem, isDue, daysUntilDue } from "@/lib/storage";
import { useSessionState } from "@/lib/useSessionState";
import { explainHref, commuteHref } from "@/lib/links";
import { REL_MARK, short } from "@/app/map/mapBits";

type Props = {
  state: Record<string, ReviewItem>;
  ready: boolean;
  onMark: (id: string) => void;
  onReset: (id: string) => void;
};

/** 회독 수에 따른 칩 색 */
const ROUND_CHIP = [
  "border-slate-200 bg-white text-slate-600",
  "border-emerald-300 bg-emerald-50 text-emerald-900",
  "border-emerald-500 bg-emerald-200 text-emerald-950",
  "border-emerald-700 bg-emerald-600 text-white",
];
const roundCls = (r: number) => ROUND_CHIP[Math.min(r, 3)];
const PRI_DOT: Record<string, string> = { 상: "bg-rose-500", 중: "bg-sky-500", 하: "bg-slate-300" };

type Place = { code: string; label: string; area: string; group: string; node: RMNode };

export default function ReviewMap({ state, ready, onMark, onReset }: Props) {
  const [data, setData] = useState<RMCourse[] | null>(null);
  const [err, setErr] = useState(false);
  const [code, setCode] = useSessionState("review-map-course", "CA");
  const [sel, setSel] = useSessionState("review-map-sel", "");
  const [dueOnly, setDueOnly] = useSessionState("review-map-due", false);

  useEffect(() => {
    let alive = true;
    fetch("/api/review-map")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: RMCourse[]) => alive && setData(d))
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
    };
  }, []);

  /** 제목 → 지도 위 자리(처음 나온 곳) · 상위 제목 → 하위 토픽들 */
  const { places, kidsOf } = useMemo(() => {
    const places = new Map<string, Place>();
    const kidsOf = new Map<string, RMNode[]>();
    for (const c of data ?? [])
      for (const a of c.areas)
        for (const g of a.groups)
          for (const n of g.nodes) {
            if (!places.has(n.t)) places.set(n.t, { code: c.code, label: c.label, area: a.name, group: g.name, node: n });
            if (n.up) {
              const k = kidsOf.get(n.up) ?? [];
              if (!k.some((x) => x.t === n.t)) k.push(n);
              kidsOf.set(n.up, k);
            }
          }
    return { places, kidsOf };
  }, [data]);

  const item = (id: string) => (ready ? getItem(state, id) : getItem({}, id));
  const course = data?.find((c) => c.code === code) ?? data?.[0];
  const selPlace = sel ? places.get(sel) : undefined;

  /** 고른 토픽과 이어진 토픽 제목 — 지도에서 도드라지게 */
  const linked = useMemo(() => {
    const s = new Set<string>();
    if (!selPlace) return s;
    const n = selPlace.node;
    if (n.up) s.add(n.up);
    for (const k of kidsOf.get(n.t) ?? []) s.add(k.t);
    for (const x of n.co) s.add(x.t);
    return s;
  }, [selPlace, kidsOf]);

  const pick = (t: string) => {
    const p = places.get(t);
    if (!p) return;
    setSel(t);
    if (p.code !== code) setCode(p.code);
    // 다른 과목이면 그려진 뒤에 그 칩으로 옮겨 간다
    setTimeout(() => {
      const el = document.querySelector(`[data-rm="${CSS.escape(t)}"]`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 60);
  };

  if (err) return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-600">지도 자료를 못 받았어요. 새로고침해 보세요.</p>;
  if (!data || !course) return <p className="p-6 text-center text-sm text-slate-400">지도를 불러오는 중…</p>;

  const countOf = (nodes: RMNode[]) => {
    const ids = new Map<string, number>();
    for (const n of nodes) ids.set(n.id, item(n.id).rounds);
    const all = ids.size;
    const done = [...ids.values()].filter((r) => r > 0).length;
    return { all, done };
  };
  const courseNodes = (c: RMCourse) => c.areas.flatMap((a) => a.groups.flatMap((g) => g.nodes));

  const Chip = ({ n, small }: { n: RMNode; small?: boolean }) => {
    const it = item(n.id);
    const due = isDue(it);
    const isSel = sel === n.t;
    const isLinked = linked.has(n.t);
    const dim = (selPlace && !isSel && !isLinked) || (dueOnly && !due);
    return (
      <button
        data-rm={n.t}
        onClick={() => (isSel ? setSel("") : pick(n.t))}
        title={`${n.t} · ${it.rounds}회독${due ? " · 복습일 지남" : ""}`}
        className={`inline-flex max-w-full items-center gap-1 rounded-lg border px-2 ${small ? "py-0.5 text-[11px]" : "py-1 text-xs"} font-medium leading-snug transition ${roundCls(it.rounds)} ${
          due ? "ring-2 ring-red-400" : ""
        } ${isSel ? "!ring-2 !ring-amber-500 ring-offset-1" : isLinked ? "ring-2 ring-sky-400" : ""} ${dim ? "opacity-35" : ""}`}
      >
        {n.p && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${PRI_DOT[n.p] ?? "bg-slate-300"}`} />}
        <span className="truncate">{short(n.t)}</span>
        {it.rounds > 0 && <span className="shrink-0 text-[10px] opacity-80">{it.rounds}</span>}
      </button>
    );
  };

  /** 분류 안 토픽을 「토픽 + 그 하위 토픽」 묶음으로 */
  const families = (nodes: RMNode[]) => {
    const out: { head: RMNode; kids: RMNode[] }[] = [];
    for (const n of nodes) {
      if (n.d === 0 || !out.length) out.push({ head: n, kids: [] });
      else out[out.length - 1].kids.push(n);
    }
    return out;
  };

  const LinkRow = ({ t, why, c }: { t: string; why: string; c?: string }) => {
    const p = places.get(t);
    if (!p) return null;
    const it = item(p.node.id);
    return (
      <li className="flex items-center gap-2">
        <button
          onClick={() => pick(t)}
          className={`inline-flex min-w-0 items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium ${roundCls(it.rounds)} ${isDue(it) ? "ring-2 ring-red-400" : ""}`}
        >
          <span className="truncate">{short(t)}</span>
          <span className="shrink-0 text-[10px] opacity-80">{it.rounds}회</span>
        </button>
        <span className="shrink-0 text-[11px] text-slate-400">
          {why}
          {c && c !== code ? ` · ${p.label}` : ""}
        </span>
      </li>
    );
  };

  return (
    <div>
      {/* 과목 고르기 */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {data.map((c) => {
          const { all, done } = countOf(courseNodes(c));
          const on = c.code === course.code;
          return (
            <button
              key={c.code}
              onClick={() => setCode(c.code)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                on ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {c.label} <span className={on ? "text-white/80" : "text-slate-400"}>{done}/{all}</span>
            </button>
          );
        })}
      </div>

      {/* 색 안내 */}
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-500">
        {["안 함", "1회", "2회", "3회 이상"].map((l, i) => (
          <span key={l} className="inline-flex items-center gap-1">
            <span className={`inline-block h-3 w-4 rounded border ${ROUND_CHIP[i]}`} />
            {l}
          </span>
        ))}
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-3 w-4 rounded border border-slate-200 bg-white ring-2 ring-red-400" />
          복습일 지남
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />상
          <span className="ml-1 h-1.5 w-1.5 rounded-full bg-sky-500" />중
        </span>
        <label className="ml-auto inline-flex items-center gap-1">
          <input type="checkbox" checked={dueOnly} onChange={(e) => setDueOnly(e.target.checked)} className="h-3.5 w-3.5 accent-red-500" />
          복습할 것만 진하게
        </label>
      </div>
      <p className="mb-4 text-xs text-slate-500">
        토픽을 누르면 <b className="text-sky-600">이어진 토픽</b>(상위·하위, 사실상 같은 토픽, 같은 문항에 함께 나온 토픽)이 파란 테두리로 보여요. 엮인 것끼리 이어서 돌려 보세요.
      </p>

      <div className="space-y-4 pb-4">
        {course.areas.map((a) => {
          const nodes = a.groups.flatMap((g) => g.nodes);
          const { all, done } = countOf(nodes);
          const pct = all ? Math.round((done / all) * 100) : 0;
          return (
            <section key={a.name} data-jump={a.name} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-3">
                <h3 className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800">{a.name}</h3>
                <span className="shrink-0 text-xs text-slate-500">
                  {done}/{all} 회독
                </span>
                <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="space-y-3">
                {a.groups.map((g) => (
                  <div key={g.name} className="flex flex-col gap-1.5 sm:flex-row sm:gap-3">
                    <div className="shrink-0 text-[11px] font-semibold text-slate-400 sm:w-28 sm:pt-1.5">{g.name}</div>
                    <div className="flex min-w-0 flex-1 flex-wrap items-start gap-1.5">
                      {families(g.nodes).map((f) =>
                        f.kids.length ? (
                          <div key={f.head.t} className="flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-1">
                            <Chip n={f.head} />
                            {f.kids.map((k) => (
                              <span key={k.t} className="inline-flex max-w-full items-center gap-0.5">
                                <span className="text-[10px] text-slate-400" title={k.rel}>
                                  {k.d > 1 ? "›" : ""}
                                  {REL_MARK[k.rel ?? ""] ?? "└"}
                                </span>
                                <Chip n={k} small />
                              </span>
                            ))}
                          </div>
                        ) : (
                          <Chip key={f.head.t} n={f.head} />
                        ),
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* 고른 토픽 — 회독하고 이어진 토픽으로 건너간다 */}
      {selPlace && (
        <div className="rm-panel sticky bottom-2 z-30 mx-auto max-w-2xl">
          <SelPanel
            place={selPlace}
            it={item(selPlace.node.id)}
            kids={kidsOf.get(selPlace.node.t) ?? []}
            siblings={(() => {
              const g = course.areas.find((a) => a.name === selPlace.area)?.groups.find((x) => x.name === selPlace.group);
              return (g?.nodes ?? []).filter((x) => x.d === 0 && x.t !== selPlace.node.t && !linked.has(x.t)).slice(0, 8);
            })()}
            onClose={() => setSel("")}
            onMark={() => onMark(selPlace.node.id)}
            onReset={() => onReset(selPlace.node.id)}
            LinkRow={LinkRow}
          />
        </div>
      )}
    </div>
  );
}

function SelPanel({
  place,
  it,
  kids,
  siblings,
  onClose,
  onMark,
  onReset,
  LinkRow,
}: {
  place: Place;
  it: ReviewItem;
  kids: RMNode[];
  siblings: RMNode[];
  onClose: () => void;
  onMark: () => void;
  onReset: () => void;
  LinkRow: (p: { t: string; why: string; c?: string }) => JSX.Element | null;
}) {
  const n = place.node;
  const dleft = daysUntilDue(it);
  // 위아래로 이미 적은 토픽은 「함께 나오는 토픽」에 다시 쓰지 않는다
  const near = new Set([n.up ?? "", ...kids.map((k) => k.t)]);
  const co = n.co.filter((x) => !near.has(x.t));
  return (
    <div className="max-h-[50vh] overflow-y-auto rounded-2xl border border-amber-300 bg-white p-4 shadow-xl">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-slate-400">
            {place.label} › {place.area} › {place.group}
          </p>
          <h4 className="font-bold text-slate-900">{n.t}</h4>
        </div>
        <button onClick={onClose} className="shrink-0 rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100" aria-label="닫기">
          ✕
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1" title="회독 횟수">
          {[1, 2, 3].map((k) => (
            <span key={k} className={`h-2.5 w-2.5 rounded-full ${it.rounds >= k ? "bg-brand-600" : "bg-slate-200"}`} />
          ))}
          <span className="ml-1 text-sm font-medium text-slate-600">{it.rounds}회</span>
        </div>
        {it.rounds > 0 && it.status !== "done" && (
          <span className={`text-xs ${dleft < 0 ? "text-red-600" : "text-slate-400"}`}>
            다음 복습 {dleft > 0 ? `${dleft}일 후` : dleft === 0 ? "오늘" : `${-dleft}일 지남`}
          </span>
        )}
        <button onClick={onMark} className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">
          +1 회독
        </button>
        {it.rounds > 0 && (
          <button onClick={onReset} className="rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:text-red-500" title="초기화">
            ↺
          </button>
        )}
        <Link href={explainHref(n.t)} className="text-xs font-medium text-brand-700 underline-offset-2 hover:underline">
          📖 토픽 설명
        </Link>
        <Link href={commuteHref(place.code, n.t)} className="text-xs font-medium text-brand-700 underline-offset-2 hover:underline">
          🚇 술술 읽기
        </Link>
      </div>

      {(n.up || kids.length > 0) && (
        <div className="mt-3">
          <p className="mb-1 text-[11px] font-semibold text-slate-500">위아래로 이어진 토픽</p>
          <ul className="space-y-1">
            {n.up && <LinkRow t={n.up} why={`상위 — ${n.rel ?? ""}${n.why ? `: ${n.why}` : ""}`} />}
            {kids.map((k) => (
              <LinkRow key={k.t} t={k.t} why={`하위 ${k.rel ?? ""}${k.why ? `: ${k.why}` : ""}`} />
            ))}
          </ul>
        </div>
      )}
      {co.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-[11px] font-semibold text-slate-500">함께 나오는 토픽</p>
          <ul className="space-y-1">
            {co.map((x) => (
              <LinkRow key={x.t} t={x.t} why={x.why} c={x.c} />
            ))}
          </ul>
        </div>
      )}
      {siblings.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-[11px] font-semibold text-slate-500">같은 분류 「{place.group}」</p>
          <ul className="space-y-1">
            {siblings.map((x) => (
              <LinkRow key={x.t} t={x.t} why="같은 분류" />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
