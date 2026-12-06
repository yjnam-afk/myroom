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
import type { RCard, RMCourse, RMNode } from "@/lib/reviewMap";
import LapReader from "./LapReader";
import { ReviewItem, getItem, daysUntilDue, markReviewed, resetItem } from "@/lib/storage";
import { CourseLaps, loadLaps, saveLaps, todayKey, todayMarks, doneToday, suggestCourse, toggleMark } from "@/lib/courseLaps";
import { useSessionState } from "@/lib/useSessionState";
import { explainHref, commuteHref } from "@/lib/links";
import { REL_MARK, short } from "@/app/map/mapBits";

type Props = {
  state: Record<string, ReviewItem>;
  ready: boolean;
  /** 회독 기록을 바꿔 저장한다 */
  onChange: (next: Record<string, ReviewItem>) => void;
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

export default function ReviewMap({ state, ready, onChange }: Props) {
  const [data, setData] = useState<RMCourse[] | null>(null);
  const [err, setErr] = useState(false);
  const [code, setCode] = useSessionState("review-map-course", "CA");
  const [sel, setSel] = useSessionState("review-map-sel", "");
  // 「체크하며 돌기」 = 칩을 누르면 오늘 체크(+1 회독), 「이어진 토픽 보기」 = 칩을 누르면 이어진 토픽이 도드라짐
  const [mode, setMode] = useSessionState<"check" | "link">("review-map-mode", "check");
  const [laps, setLaps] = useState<CourseLaps>({});
  // 회독 카드로 읽고 있는 토픽(제목) — 비어 있으면 지도
  const [reading, setReading] = useSessionState("review-map-reading", "");
  const [cards, setCards] = useState<Record<string, Record<string, RCard>>>({});
  const [today, setToday] = useState("");
  useEffect(() => {
    setLaps(loadLaps());
    setToday(todayKey());
    const re = () => setLaps(loadLaps());
    window.addEventListener("storage", re);
    return () => window.removeEventListener("storage", re);
  }, []);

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
  const idsOf = (c: RMCourse) => Array.from(new Set(c.areas.flatMap((a) => a.groups.flatMap((g) => g.nodes.map((n) => n.id)))));
  const suggested = data && today ? suggestCourse(laps, data.map((c) => c.code), today) : "";
  const marks = course && today ? todayMarks(laps, course.code, today) : new Set<string>();

  /** 오늘 체크를 켜고 끈다 — 켜면 회독 +1, 끄면 체크 전 회독 기록으로 되돌린다 */
  const toggle = (c: RMCourse, id: string) => {
    const prev = state[id] ?? null;
    const r = toggleMark(laps, c.code, id, prev, idsOf(c), today);
    setLaps(r.laps);
    saveLaps(r.laps);
    if (r.on) onChange(markReviewed(state, id));
    else {
      const next = { ...state };
      if (r.restore) next[id] = r.restore;
      else delete next[id];
      onChange(next);
    }
  };
  /** 남은 토픽을 한 번에 체크(종이로 이미 돌았을 때) */
  const markRest = (c: RMCourse) => {
    let l = laps;
    let st = state;
    for (const id of idsOf(c)) {
      if (todayMarks(l, c.code, today).has(id)) continue;
      l = toggleMark(l, c.code, id, st[id] ?? null, idsOf(c), today).laps;
      st = markReviewed(st, id);
    }
    setLaps(l);
    saveLaps(l);
    onChange(st);
  };
  const selPlace = sel ? places.get(sel) : undefined;

  /** 과목의 읽을 차례 — 지도 차례, 같은 토픽은 한 번 */
  const seqOf = (c: RMCourse) => {
    const seen = new Set<string>();
    const out: RMNode[] = [];
    for (const a of c.areas) for (const g of a.groups) for (const n of g.nodes) if (!seen.has(n.id)) (seen.add(n.id), out.push(n));
    return out;
  };
  const readPlace = reading ? places.get(reading) : undefined;
  const readCourse = readPlace ? data?.find((c) => c.code === readPlace.code) : undefined;
  // 읽는 과목의 카드를 받는다(과목마다 한 번)
  useEffect(() => {
    const c = readPlace?.code;
    if (!c || cards[c]) return;
    let alive = true;
    fetch(`/api/review-card/${c}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Record<string, RCard>) => alive && setCards((m) => ({ ...m, [c]: d })))
      .catch(() => alive && setCards((m) => ({ ...m, [c]: {} })));
    return () => {
      alive = false;
    };
  }, [readPlace?.code, cards]);
  const isRead = (t: string) => {
    const p = places.get(t);
    return !!p && !!today && todayMarks(laps, p.code, today).has(p.node.id);
  };
  const setRead = (t: string, on: boolean) => {
    const p = places.get(t);
    const c = p && data?.find((x) => x.code === p.code);
    if (!p || !c || isRead(t) === on) return;
    toggle(c, p.node.id);
  };
  const openRead = (t: string) => {
    const p = places.get(t);
    if (!p) return;
    if (p.code !== code) setCode(p.code);
    setReading(t);
  };
  /** 오늘 아직 안 읽은 첫 토픽(다 읽었으면 첫 토픽) */
  const firstUnread = (c: RMCourse) => {
    const seq = seqOf(c);
    const m = today ? todayMarks(laps, c.code, today) : new Set<string>();
    return (seq.find((n) => !m.has(n.id)) ?? seq[0])?.t;
  };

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

  // 컴포넌트가 아니라 그리는 함수로 — 누를 때마다 칩이 새로 만들어지지 않게
  const chip = (n: RMNode, small?: boolean) => {
    const it = item(n.id);
    const checked = marks.has(n.id);
    const isSel = sel === n.t;
    const isLinked = linked.has(n.t);
    const dim = mode === "link" && selPlace && !isSel && !isLinked;
    return (
      <button
        key={n.t}
        data-rm={n.t}
        onClick={() => (mode === "check" ? openRead(n.t) : isSel ? setSel("") : pick(n.t))}
        title={`${n.t} · ${it.rounds}회독${checked ? " · 오늘 체크함" : ""}`}
        className={`inline-flex max-w-full items-center gap-1 rounded-lg border px-2 ${small ? "py-0.5 text-[11px]" : "py-1 text-xs"} font-medium leading-snug transition ${roundCls(it.rounds)} ${
          mode === "check" && checked ? "ring-2 ring-amber-400" : ""
        } ${mode === "link" ? (isSel ? "!ring-2 !ring-amber-500 ring-offset-1" : isLinked ? "ring-2 ring-sky-400" : "") : ""} ${dim ? "opacity-35" : ""}`}
      >
        {mode === "check" && <span className={`shrink-0 text-[11px] ${checked ? "" : "opacity-30"}`}>{checked ? "✅" : "☐"}</span>}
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
          className={`inline-flex min-w-0 items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium ${roundCls(it.rounds)}`}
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
      <TodayCard
        data={data}
        laps={laps}
        today={today}
        suggested={suggested}
        current={course.code}
        onOpen={(c) => {
          setCode(c);
          setMode("check");
        }}
      />

      {/* 과목 고르기 — 몇 바퀴 돌았나 */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {data.map((c) => {
          const on = c.code === course.code;
          const n = laps[c.code]?.laps ?? 0;
          const fin = today && doneToday(laps, c.code, today);
          return (
            <button
              key={c.code}
              onClick={() => setCode(c.code)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                on ? "bg-brand-600 text-white" : c.code === suggested ? "border-2 border-amber-400 bg-amber-50 text-amber-900" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {fin ? "✅ " : c.code === suggested ? "▶ " : ""}
              {c.label} <span className={on ? "text-white/80" : "text-slate-400"}>{n}바퀴</span>
            </button>
          );
        })}
      </div>

      {/* 누르면 무엇을 하나 */}
      <div className="mb-3 flex gap-1 rounded-xl bg-slate-100 p-1 text-xs">
        {(
          [
            ["check", "📖 회독하기"],
            ["link", "🔗 이어진 토픽 보기"],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            onClick={() => {
              setMode(v);
              setSel("");
            }}
            className={`flex-1 rounded-lg px-2 py-1.5 font-semibold ${mode === v ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {mode === "check" && today && (
        <LapBar
          label={course.label}
          all={idsOf(course).length}
          checked={idsOf(course).filter((id) => marks.has(id)).length}
          fin={doneToday(laps, course.code, today)}
          laps={laps[course.code]?.laps ?? 0}
          onStart={() => {
            const t = firstUnread(course);
            if (t) openRead(t);
          }}
          onRest={() => {
            const left = idsOf(course).filter((id) => !marks.has(id)).length;
            if (window.confirm(`${course.label}의 남은 ${left}개 토픽을 읽음으로 처리할까요? (종이로 이미 돈 날 — 각각 회독 +1)`)) markRest(course);
          }}
        />
      )}

      {/* 색 안내 */}
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-500">
        {["안 함", "1회", "2회", "3회 이상"].map((l, i) => (
          <span key={l} className="inline-flex items-center gap-1">
            <span className={`inline-block h-3 w-4 rounded border ${ROUND_CHIP[i]}`} />
            {l}
          </span>
        ))}
        {mode === "check" && (
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-3 w-4 rounded border border-slate-200 bg-white ring-2 ring-amber-400" />
            오늘 읽음
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />상
          <span className="ml-1 h-1.5 w-1.5 rounded-full bg-sky-500" />중
        </span>
      </div>
      <p className="mb-4 text-xs text-slate-500">
        {mode === "check" ? (
          <>「회독 시작」을 누르면 지도 차례대로 토픽 카드(정의 · 특징 · 키워드 · 표 항목 · 이어진 토픽)가 한 장씩 열려요. 다 읽고 넘기면 회독 +1, 과목 토픽을 다 읽으면 그 과목이 한 바퀴 올라가요. 지도에서 토픽을 눌러 그 카드부터 읽어도 돼요.</>
        ) : (
          <>토픽을 누르면 <b className="text-sky-600">이어진 토픽</b>(상위·하위, 사실상 같은 토픽, 같은 문항에 함께 나온 토픽)이 파란 테두리로 보여요.</>
        )}
      </p>

      <div className="space-y-4 pb-4">
        {course.areas.map((a) => {
          const nodes = a.groups.flatMap((g) => g.nodes);
          const { all, done } = countOf(nodes);
          const areaIds = Array.from(new Set(nodes.map((n) => n.id)));
          const got = mode === "check" ? areaIds.filter((id) => marks.has(id)).length : done;
          const pct = all ? Math.round((got / all) * 100) : 0;
          return (
            <section key={a.name} data-jump={a.name} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-3">
                <h3 className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800">{a.name}</h3>
                <span className="shrink-0 text-xs text-slate-500">
                  {mode === "check" ? `오늘 ${got}/${all}` : `${got}/${all} 회독`}
                </span>
                <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${mode === "check" ? "bg-amber-400" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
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
                            {chip(f.head)}
                            {f.kids.map((k) => (
                              <span key={k.t} className="inline-flex max-w-full items-center gap-0.5">
                                <span className="text-[10px] text-slate-400" title={k.rel}>
                                  {k.d > 1 ? "›" : ""}
                                  {REL_MARK[k.rel ?? ""] ?? "└"}
                                </span>
                                {chip(k, true)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          chip(f.head)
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
      {readPlace && readCourse && (() => {
        const seq = seqOf(readCourse);
        const i = seq.findIndex((n) => n.id === readPlace.node.id);
        const m = today ? todayMarks(laps, readCourse.code, today) : new Set<string>();
        const n = readPlace.node;
        const near: { t: string; why: string }[] = [];
        if (n.up) near.push({ t: n.up, why: `상위 · ${n.rel ?? ""}` });
        for (const k of kidsOf.get(n.t) ?? []) near.push({ t: k.t, why: `하위 · ${k.rel ?? ""}` });
        for (const x of n.co) if (!near.some((y) => y.t === x.t)) near.push({ t: x.t, why: x.c !== readCourse.code ? `${x.why} · ${data.find((c) => c.code === x.c)?.label ?? ""}` : x.why });
        const go = (j: number) => (seq[j] ? () => setReading(seq[j].t) : undefined);
        return (
          <LapReader
            title={n.t}
            node={n}
            place={`${readPlace.label} › ${readPlace.area} › ${readPlace.group}`}
            card={cards[readCourse.code] ? (cards[readCourse.code][n.t] ?? null) : undefined}
            pos={i + 1}
            total={seq.length}
            done={seq.filter((x) => m.has(x.id)).length}
            rounds={item(n.id).rounds}
            read={m.has(n.id)}
            linked={near
              .filter((x) => places.has(x.t))
              .map((x) => ({ ...x, rounds: item(places.get(x.t)!.node.id).rounds, read: isRead(x.t) }))}
            onClose={() => {
              const t = n.t;
              setReading("");
              setTimeout(() => document.querySelector(`[data-rm="${CSS.escape(t)}"]`)?.scrollIntoView({ block: "center" }), 60);
            }}
            onPrev={go(i - 1)}
            onNext={go(i + 1)}
            onRead={() => setRead(n.t, true)}
            onUnread={() => setRead(n.t, false)}
            onJump={openRead}
          />
        );
      })()}

      {mode === "link" && selPlace && (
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
            onMark={() => onChange(markReviewed(state, selPlace.node.id))}
            onReset={() => onChange(resetItem(state, selPlace.node.id))}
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

/** 오늘 돌 과목 — 바퀴 수가 가장 적고 오래전에 돈 과목. 13과목을 다 돌면 전체가 한 바퀴 */
function TodayCard({
  data,
  laps,
  today,
  suggested,
  current,
  onOpen,
}: {
  data: RMCourse[];
  laps: CourseLaps;
  today: string;
  suggested: string;
  current: string;
  onOpen: (code: string) => void;
}) {
  if (!today || !suggested) return null;
  const codes = data.map((c) => c.code);
  const min = Math.min(...codes.map((c) => laps[c]?.laps ?? 0));
  const left = codes.filter((c) => (laps[c]?.laps ?? 0) === min);
  const sug = data.find((c) => c.code === suggested)!;
  const doneNow = codes.filter((c) => doneToday(laps, c, today));
  const going = (laps[suggested]?.today?.date === today && Object.keys(laps[suggested]!.today!.marks).length) || 0;
  return (
    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold text-amber-900">
          📅 오늘의 과목 — {sug.label}
          <span className="ml-1 font-medium text-amber-700">({(laps[suggested]?.laps ?? 0) + 1}바퀴째{going ? " · 돌던 중" : ""})</span>
        </h2>
        {current !== suggested && (
          <button onClick={() => onOpen(suggested)} className="ml-auto rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600">
            이 과목 펴기
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-amber-800">
        {doneNow.length > 0 && <>오늘 끝낸 과목: {doneNow.map((c) => data.find((x) => x.code === c)!.label).join(", ")} · </>}
        13과목을 다 돌면 전체 한 바퀴 — 지금 전체 <b>{min + 1}바퀴째</b>, 이번 바퀴에 남은 과목 {left.length}개
        {left.length <= 4 ? ` (${left.map((c) => data.find((x) => x.code === c)!.label).join(", ")})` : ""}
      </p>
    </div>
  );
}

/** 오늘 이 과목을 얼마나 돌았나 */
function LapBar({
  label,
  all,
  checked,
  fin,
  laps,
  onStart,
  onRest,
}: {
  label: string;
  all: number;
  checked: number;
  fin: boolean;
  laps: number;
  onStart: () => void;
  onRest: () => void;
}) {
  const pct = all ? Math.round((checked / all) * 100) : 0;
  return (
    <div className="under-gnb sticky top-[57px] z-20 mb-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
      <div className="flex items-center gap-2 text-xs">
        <span className="min-w-0 flex-1 font-semibold text-slate-700">
          {fin ? `🎉 ${label} ${laps}바퀴째 끝!` : `${label} 오늘 ${checked} / ${all}`}
        </span>
        {!fin && checked < all && (
          <button onClick={onRest} className="shrink-0 rounded-lg px-1.5 py-1 text-[11px] text-slate-400 underline-offset-2 hover:underline">
            남은 {all - checked}개 읽음 처리
          </button>
        )}
      </div>
      <button onClick={onStart} className="mt-2 w-full rounded-lg bg-brand-600 px-3 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
        {fin ? "📖 한 번 더 훑어보기" : checked ? `📖 이어서 회독 (남은 ${all - checked}개)` : `📖 ${label} 회독 시작`}
      </button>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${fin ? "bg-emerald-500" : "bg-amber-400"} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
