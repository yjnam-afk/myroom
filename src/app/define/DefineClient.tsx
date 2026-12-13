"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { explainHref } from "@/lib/links";
import { DOMAINS } from "@/lib/domains";
import type { DefItem, DefPart } from "@/lib/defineData";
import { type Mark, type Store, loadStore, saveStore, ymd, shiftDay, curOf, lastOf, doneCount, setsOn, fullOn, streakOf, withLog } from "@/lib/setProgress";

/**
 * 정의 쓰기 화면 — 과목을 고르면 그 과목 토픽 10개씩(2026-12-13 "정의 쓰기도 매일 10개 도메인별로").
 * 토픽 이름만 보고 정의 한 문장 + 특징 3개를 쓴 뒤 「썼다」를 눌러야 교재 정의가 열린다.
 * 진도는 매일 5문제와 같은 방식(`lib/setProgress.ts`)으로 과목마다 따로, 이 브라우저 localStorage(`define-v1`)에만 남는다.
 */
const KEY = "define-v1";
const PER = 10;
const CHIPS = DOMAINS.map((d) => ({ code: d.code as string, label: d.label }));
const cache = new Map<string, DefItem[]>();

const PRIO_BADGE = { 상: "bg-red-100 text-red-700", 중: "bg-blue-100 text-blue-700", 하: "bg-slate-100 text-slate-500", "": "bg-slate-50 text-slate-400" } as const;
const squeeze = (s: string) => s.toLowerCase().replace(/[\s·,.()[\]{}'"‘’“”/\-_:;~]/g, "");
/**
 * 친 글과 맞춰 볼 말 — 교재 정의에서 색으로 강조된 말(채점 키워드). 강조 표시가 없는 정의는
 * 교재 키워드 가운데 정의(원문·답안지용)에 그대로 나오는 말을 쓴다. 그것도 없으면 맞춰 보지 않는다.
 */
function keysOf(item: DefItem): string[] {
  const marked = [...new Set([...item.full.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1].trim()).filter(Boolean))];
  if (marked.length) return marked;
  const body = squeeze([item.full, item.def, ...(item.pairs ?? []).map((p) => p.def)].join(" "));
  return [...new Set(item.keywords.map((k) => k.replace(/^\[[^\]]*\]\s*/, "").trim()).filter((k) => squeeze(k).length >= 2 && body.includes(squeeze(k))))];
}
/** `**강조**` 를 굵게 */
function Bold({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*.+?\*\*)/g).map((t, i) =>
        t.startsWith("**") ? (
          <b key={i} className="text-red-700">
            {t.slice(2, -2)}
          </b>
        ) : (
          <span key={i}>{t}</span>
        ),
      )}
    </>
  );
}

export default function DefineClient() {
  const [today, setToday] = useState<string | null>(null);
  const [store, setStore] = useState<Store>({ sets: {} });
  const [dom, setDom] = useState<string | null>(null);
  const [view, setView] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [items, setItems] = useState<DefItem[] | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    const t = ymd(new Date());
    const st = loadStore(KEY);
    setToday(t);
    setStore(st);
    if (st.dom && CHIPS.some((c) => c.code === st.dom)) {
      setDom(st.dom);
      setView(curOf(st.sets[st.dom], t));
    }
    fetch("/api/define/INDEX")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: Record<string, number>) => setCounts(j))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!dom) return;
    const hit = cache.get(dom);
    if (hit) {
      setItems(hit);
      setErr(false);
      return;
    }
    let dead = false;
    setItems(null);
    setErr(false);
    fetch(`/api/define/${dom}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: DefItem[]) => {
        if (dead) return;
        cache.set(dom, j);
        setItems(j);
      })
      .catch(() => !dead && setErr(true));
    return () => {
      dead = true;
    };
  }, [dom]);

  const pick = (code: string) => {
    if (!today) return;
    setDom(code);
    setView(curOf(store.sets[code], today));
    setStore((prev) => {
      const next = { ...prev, dom: code };
      saveStore(KEY, next);
      return next;
    });
  };

  const total = items ? Math.max(1, Math.ceil(items.length / PER)) : 0;
  /** 이 묶음의 토픽 10개 — 끝까지 가면 처음 묶음으로 돌아온다 */
  const set = useMemo(() => {
    if (!items || !items.length || !total) return [];
    const k = view % total;
    return items.slice(k * PER, k * PER + PER);
  }, [items, view, total]);

  const logs = dom ? store.sets[dom] : undefined;
  const marks = logs?.[String(view)]?.s ?? {};
  const done = !!logs?.[String(view)]?.done;
  const mark = useCallback(
    (title: string, v: Mark | null) => {
      if (!dom || !today || !set.length) return;
      setStore((prev) => {
        const next = withLog(
          prev,
          dom,
          view,
          today,
          () => set.map((x) => x.title),
          (l) => {
            const s = { ...(l.s ?? {}) };
            if (v) s[title] = v;
            else delete s[title];
            return { ...l, s };
          },
        );
        saveStore(KEY, next);
        return next;
      });
    },
    [dom, today, set, view],
  );

  const wrote = set.filter((x) => marks[x.title] === "ok").length;
  const gaveUp = set.filter((x) => marks[x.title] === "no").length;
  const streak = today ? streakOf(store, today) : 0;
  const cur = today ? curOf(logs, today) : 0;
  const last = lastOf(logs);
  const lap = total ? Math.floor(view / total) + 1 : 1;
  const week = today ? Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6)) : [];
  const label = CHIPS.find((c) => c.code === dom)?.label ?? "";

  return (
    <div>
      <PageHeader
        title="✍️ 정의 쓰기"
        desc="과목을 고르면 그 과목 토픽 10개. 이름만 보고 정의 한 문장 + 특징 3개를 쓰고, 다 쓴 뒤에만 교재 정의를 본다."
        up={[
          { href: "/daily", label: "🔥 매일 5문제" },
          { href: "/explain", label: "💡 토픽 설명" },
        ]}
      />

      <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-2 text-xs font-semibold text-slate-500">
          과목 <span className="font-normal text-slate-400">· 숫자 = 끝낸 묶음 / 전체 묶음(10개씩) · 과목마다 진도가 따로다</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CHIPS.map((c) => {
            const on = c.code === dom;
            const n = counts[c.code] ? Math.ceil(counts[c.code] / PER) : 0;
            const dn = doneCount(store.sets[c.code]);
            const todayDone = today ? Object.values(store.sets[c.code] ?? {}).some((l) => l.done === today) : false;
            return (
              <button
                key={c.code}
                onClick={() => pick(c.code)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  on
                    ? "border-slate-900 bg-slate-900 text-amber-300"
                    : todayDone
                      ? "border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {todayDone ? "🔥 " : ""}
                {c.label}
                {n > 0 && (
                  <span className="ml-1 font-normal opacity-70">
                    {dn % n}/{n}
                    {dn >= n ? ` · ${Math.floor(dn / n) + 1}바퀴` : ""}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {!dom && (
        <p className="rounded-2xl bg-slate-900 p-5 text-sm font-bold text-amber-200">
          과목부터 골라라. 정의는 눈으로 외우는 게 아니다. 손으로 써야 시험장에서 나온다.
        </p>
      )}

      {dom && (
        <section className="mb-5 rounded-2xl bg-slate-900 p-4 text-white shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setView((v) => Math.max(0, v - 1))}
                disabled={view <= 0}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-sm hover:bg-white/10 disabled:opacity-30"
                aria-label="앞 묶음"
              >
                ←
              </button>
              <div className="min-w-[10.5rem] text-center">
                <div className="text-lg font-black">
                  {label} <span className="text-amber-300">{view + 1}</span>번째 묶음
                </div>
                <div className="text-[11px] text-amber-300">
                  {view < cur ? "지난 묶음" : view > cur ? "한 묶음 더" : "오늘 몫"}
                  {total > 0 ? ` · 전체 ${total}묶음${lap > 1 ? ` · ${lap}바퀴째` : ""}` : ""}
                </div>
              </div>
              <button
                onClick={() => setView((v) => Math.min(last, v + 1))}
                disabled={view >= last}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-sm hover:bg-white/10 disabled:opacity-30"
                aria-label="다음 묶음"
              >
                →
              </button>
              {view !== cur && (
                <button onClick={() => setView(cur)} className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-slate-900">
                  오늘 몫으로
                </button>
              )}
            </div>
            <div className="text-right">
              <div className="text-2xl font-black text-amber-300">
                {wrote} <span className="text-sm font-bold text-white/70">/ {set.length || PER} 썼다</span>
              </div>
              <div className="text-[11px] text-white/70">
                {streak > 0 ? `🔥 ${streak}일 연속 한 묶음` : "연속 기록 0일 — 오늘부터 쌓아라"}
              </div>
            </div>
          </div>
          <div className="mt-3 flex gap-1">
            {set.map((x, i) => {
              const m = marks[x.title];
              return (
                <div
                  key={i}
                  className={`h-2 flex-1 rounded-full ${m === "ok" ? "bg-amber-400" : m === "no" ? "bg-red-500" : "bg-white/15"}`}
                  title={`${i + 1}. ${x.title} — ${m === "ok" ? "썼다" : m === "no" ? "못 썼다" : "아직"}`}
                />
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-sm font-bold text-amber-200">
              {set.length > 0 && wrote >= set.length
                ? "이 묶음 끝. 힘 남았으면 한 묶음 더 써라."
                : set.length > 0 && wrote + gaveUp >= set.length
                  ? `못 쓴 ${gaveUp}개는 정의를 덮고 다시 써라. 읽은 것과 쓴 것은 다르다.`
                  : view < cur
                    ? "지난 묶음이다. 못 쓴 것부터 다시 써라."
                    : "정의 먼저 열면 안 쓴 것이다. 27~30칸 한 문장 + 특징 3개. 종이에 써라."}
            </p>
            {done && view < last && (
              <button
                onClick={() => setView(view + 1)}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-900 hover:bg-amber-300"
              >
                {label} 한 묶음 더 →
              </button>
            )}
          </div>
          {week.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-white/60">
              <span>최근 7일</span>
              {week.map((d) => {
                const n = setsOn(store, d);
                return (
                  <span
                    key={d}
                    className={`rounded-md px-1.5 py-0.5 font-bold ${
                      fullOn(store, d) ? "bg-amber-400 text-slate-900" : n > 0 ? "bg-white/20 text-white" : "bg-white/5 text-white/50"
                    }`}
                    title={`${d} — 끝낸 묶음 ${n}개`}
                  >
                    {Number(d.slice(8))}일 {n > 0 ? `${n}묶음` : "–"}
                  </span>
                );
              })}
            </div>
          )}
        </section>
      )}

      {dom && err && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          목록을 받지 못했어요. 통신 상태를 보고 다시 열어 주세요.
        </p>
      )}
      {dom && !items && !err && <p className="p-6 text-center text-sm text-slate-400">토픽을 가져오는 중…</p>}

      {set.map((x, i) => (
        <DefCard key={`${dom}-${view}-${x.title}`} no={i + 1} item={x} mark={marks[x.title]} onMark={(v) => mark(x.title, v)} />
      ))}

      {dom && items && (
        <p className="mt-6 text-xs leading-relaxed text-slate-400">
          {label} 교재 토픽 {items.length}개를 10개씩 낸다. 차례는 교재 중요도 상 → 중 → 하, 같은 중요도 안에서는 토픽 지도 차례다. 정의·특징·키워드는
          교재 서브노트 그대로이고(답안지용 정의는 교재 정의에서 조사·수식어만 던 27~30칸), 진도 기록은 이 브라우저에만 남는다.
        </p>
      )}
    </div>
  );
}

function Part({ p }: { p: DefPart }) {
  return (
    <tr>
      <td className="w-[26%] border border-slate-400 px-2 py-1.5 text-center align-middle text-[12.5px] font-bold text-slate-800">{p.name}</td>
      <td className="border border-slate-400 px-2 py-1.5 text-[13px] leading-relaxed text-slate-900">
        {p.lead && <div className="text-[11.5px] text-slate-500">리드문: {p.lead}</div>}
        <div className="font-semibold">{p.def}</div>
        {p.features?.length ? <div className="text-[12.5px] text-slate-700">특징) {p.features.map((f, i) => `${i + 1}) ${f}`).join("  ")}</div> : null}
      </td>
    </tr>
  );
}

function DefCard({ no, item, mark, onMark }: { no: number; item: DefItem; mark?: Mark; onMark: (v: Mark | null) => void }) {
  const [text, setText] = useState("");
  const open = mark != null;
  const keys = useMemo(() => keysOf(item), [item]);
  const typed = squeeze(text);
  const hit = keys.filter((k) => typed.includes(squeeze(k))).length;
  return (
    <section
      className={`mb-3 overflow-hidden rounded-2xl border-2 bg-white shadow-sm ${
        mark === "ok" ? "border-amber-400" : mark === "no" ? "border-red-300" : "border-slate-200"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 bg-slate-100 px-4 py-2">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-900 text-[11px] font-black text-amber-300">{no}</span>
        <h2 className="min-w-0 flex-1 break-keep text-[15px] font-black text-slate-900">{item.title}</h2>
        <span className="flex flex-wrap items-center gap-1">
          {item.odds && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${item.odds.tier === "상" ? "bg-amber-400 text-amber-950" : "bg-amber-100 text-amber-800"}`}
              title={`${item.odds.round}회 출제 가능성 ${item.odds.rank}위`}
            >
              🎯 {item.odds.round}회 {item.odds.tier} · {item.odds.rank}위
            </span>
          )}
          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${PRIO_BADGE[item.prio]}`}>{item.prio ? `중요도 ${item.prio}` : "중요도 없음"}</span>
        </span>
      </div>

      <div className="px-4 py-3">
        {!open && (
          <>
            <p className="text-xs leading-relaxed text-slate-500">
              {item.pairs?.length ? (
                <>
                  개념마다 정의 한 문장 + 특징 3개: <b className="text-slate-800">{item.pairs.map((p) => p.name).join(" · ")}</b>
                </>
              ) : (
                <>정의 한 문장(27~30칸) + 특징 3개{item.subs?.length ? <> · 하위 개념도: <b className="text-slate-800">{item.subs.map((p) => p.name).join(" · ")}</b></> : null}</>
              )}
            </p>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={2}
              placeholder="종이에 썼으면 비워 둬라. 여기에 치면 정의를 열 때 내가 쓴 것과 나란히 보인다."
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button onClick={() => onMark("ok")} className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-brand-800">
                ✍️ 썼다 — 정의 보기
              </button>
              <button
                onClick={() => onMark("no")}
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
              >
                못 썼다 — 정의 보기
              </button>
            </div>
          </>
        )}

        {open && (
          <>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${mark === "ok" ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-700"}`}>
                {mark === "ok" ? "✍️ 썼다" : "✗ 못 썼다"}
              </span>
              {mark === "no" && (
                <button onClick={() => onMark("ok")} className="rounded-lg bg-brand-700 px-3 py-1 text-xs font-bold text-white hover:bg-brand-800">
                  정의 덮고 다시 썼다
                </button>
              )}
              <button onClick={() => onMark(null)} className="text-xs text-slate-400 underline hover:text-slate-600">
                정의 닫기(기록 지움)
              </button>
              <Link href={explainHref(item.title)} prefetch={false} className="ml-auto text-xs font-semibold text-brand-700 underline">
                💡 토픽 설명 →
              </Link>
            </div>

            {text.trim() && (
              <div className="mb-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
                <div className="mb-0.5 text-[11px] font-bold text-slate-500">
                  내가 쓴 것{keys.length > 0 ? ` · 교재 정의의 핵심어 ${hit}/${keys.length}` : ""}
                </div>
                <div className="whitespace-pre-wrap">{text}</div>
                {keys.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {keys.map((k) => {
                      const ok = typed.includes(squeeze(k));
                      return (
                        <span key={k} className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${ok ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}>
                          {ok ? "○" : "✗"} {k}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <table className="w-full border-collapse">
              <tbody>
                {item.lead && (
                  <tr>
                    <td className="w-[26%] border border-slate-400 px-2 py-1.5 text-center align-middle text-[12.5px] font-bold text-slate-800">리드문</td>
                    <td className="border border-slate-400 px-2 py-1.5 text-[13px] text-slate-900">{item.lead}</td>
                  </tr>
                )}
                {item.def && (
                  <tr>
                    <td className="w-[26%] border border-slate-400 px-2 py-1.5 text-center align-middle text-[12.5px] font-bold text-slate-800">정의</td>
                    <td className="border border-slate-400 px-2 py-1.5 text-[14px] font-bold leading-relaxed text-slate-900">{item.def}</td>
                  </tr>
                )}
                {item.def && (
                  <tr>
                    <td className="w-[26%] border border-slate-400 px-2 py-1.5 text-center align-middle text-[12.5px] font-bold text-slate-800">특징</td>
                    <td className="border border-slate-400 px-2 py-1.5 text-[13px] text-slate-900">
                      {item.features.length ? item.features.map((f, i) => `${i + 1}) ${f}`).join("  ") : <span className="text-slate-400">(교재에 따로 적혀 있지 않음)</span>}
                    </td>
                  </tr>
                )}
                {item.pairs?.map((p) => <Part key={p.name} p={p} />)}
                {item.subs?.map((p) => <Part key={p.name} p={p} />)}
              </tbody>
            </table>
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-600">
              <b className="text-slate-500">교재 정의 원문</b> — <Bold text={item.full} />
            </p>
            {item.keywords.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="text-[11px] font-bold text-slate-500">키워드</span>
                {item.keywords.map((k) => (
                  <span key={k} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                    {k}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
