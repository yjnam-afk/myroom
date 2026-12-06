"use client";

/**
 * 회독 카드 — 과목 토픽을 지도 차례대로 한 장씩 다시 읽는다.
 *
 * 2026-12-06 "회독관리 뭐지?... 체크만 해?..." — 칩을 눌러 체크만 하던 것을, 토픽마다 「외울 것」(정의 · 특징 · 키워드 · 표 항목)을
 * 읽고 「다 읽었어요 · 다음」을 누르면 회독 +1 이 되고 다음 토픽으로 넘어가게 했다. 글자는 교재 서브노트 그대로다(`reviewCards`).
 * 「🙈 가리고 떠올리기」를 켜면 내용을 가려 두고, 먼저 떠올려 본 뒤 펼쳐서 견준다.
 * 이어진 토픽(상위·하위 · 함께 나오는 토픽)도 같이 보이고, 누르면 그 토픽 카드로 건너간다.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { RCard, RMNode } from "@/lib/reviewMap";
import { explainHref } from "@/lib/links";
import { useSessionState } from "@/lib/useSessionState";

type Linked = { t: string; why: string; rounds: number; read: boolean };

export default function LapReader({
  title,
  node,
  place,
  card,
  pos,
  total,
  done,
  rounds,
  read,
  linked,
  onClose,
  onPrev,
  onNext,
  onRead,
  onUnread,
  onJump,
}: {
  title: string;
  node: RMNode;
  /** 과목 › 영역 › 분류 */
  place: string;
  card?: RCard | null;
  pos: number;
  total: number;
  done: number;
  rounds: number;
  read: boolean;
  linked: Linked[];
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onRead: () => void;
  onUnread: () => void;
  onJump: (t: string) => void;
}) {
  const [hide, setHide] = useSessionState("review-reader-hide", false);
  const [shown, setShown] = useState(false);
  // 토픽이 바뀌면 다시 가린다 · 맨 위로
  useEffect(() => {
    setShown(false);
    document.getElementById("lap-reader-body")?.scrollTo({ top: 0 });
  }, [title]);
  // 읽는 동안 뒤 화면이 같이 굴러가지 않게
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const covered = hide && !shown;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      {/* 머리 — 몇 번째인가 */}
      <div className="shrink-0 border-b border-slate-200 bg-white px-4 pb-2 pt-3">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <button onClick={onClose} className="shrink-0 rounded-lg px-2 py-1 text-lg text-slate-500 hover:bg-slate-100" aria-label="지도로 돌아가기">
            ✕
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] text-slate-400">{place}</p>
            <p className="text-xs font-semibold text-slate-700">
              {pos} / {total}번째 · 오늘 읽음 {done}
            </p>
          </div>
          <label className="flex shrink-0 items-center gap-1 text-[11px] text-slate-500">
            <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} className="h-3.5 w-3.5 accent-brand-600" />
            🙈 가리고 떠올리기
          </label>
        </div>
        <div className="mx-auto mt-2 h-1.5 max-w-2xl overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* 본문 */}
      <div id="lap-reader-body" className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto max-w-2xl space-y-4 pb-6">
          {node.up && (
            <p className="text-xs text-slate-500">
              ↳ <b className="text-slate-700">{node.up}</b>의 {node.rel}
              {node.why ? ` — ${node.why}` : ""}
            </p>
          )}
          <div>
            <h2 className="text-xl font-bold leading-snug text-slate-900">{title}</h2>
            <p className="mt-1 text-xs text-slate-500">
              지금까지 {rounds}회독{read ? " · ✅ 오늘 읽음" : ""}
              {node.p ? ` · 중요도 ${node.p}` : ""}
            </p>
          </div>

          {card?.why && <p className="rounded-xl bg-slate-50 px-3 py-2 text-[13px] leading-relaxed text-slate-600">💡 {card.why}</p>}

          {covered ? (
            <button
              onClick={() => setShown(true)}
              className="w-full rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/50 px-4 py-10 text-sm font-semibold text-brand-700"
            >
              정의 · 특징 · 키워드 · 표 항목을 먼저 떠올려 보고
              <br />
              눌러서 펼쳐 보세요
            </button>
          ) : card && (card.def || card.pair || card.f || card.k || card.tb) ? (
            <div className="space-y-4 text-[14px] leading-relaxed text-slate-800">
              <Sec label="정의">
                {card.pair ? (
                  <ul className="space-y-1.5">
                    {card.pair.map((p) => (
                      <li key={p.n}>
                        <b className="text-slate-900">{p.n}</b> — {p.d}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{card.def}</p>
                )}
                {!!card.subs?.length && (
                  <ul className="mt-2 space-y-1 border-l-2 border-brand-200 pl-3 text-[13px]">
                    {card.subs.map((p) => (
                      <li key={p.n}>
                        <b className="text-slate-900">{p.n}</b> — {p.d}
                      </li>
                    ))}
                  </ul>
                )}
              </Sec>
              {!!card.f?.length && (
                <Sec label="특징">
                  <ol className="list-inside list-decimal space-y-0.5">
                    {card.f.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ol>
                </Sec>
              )}
              {!!card.k?.length && (
                <Sec label="키워드">
                  <Chips items={card.k} strong />
                </Sec>
              )}
              {card.tb?.map((b) => (
                <Sec key={b.n} label={b.n}>
                  <Chips items={b.items} />
                </Sec>
              ))}
            </div>
          ) : card === undefined ? (
            <p className="py-8 text-center text-sm text-slate-400">불러오는 중…</p>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-500">교재 쪽이 없는 토픽이에요(교재 차례에만 이름이 있다). 토픽 설명에서 출제 문항을 볼 수 있어요.</p>
          )}

          {linked.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-bold text-slate-500">🔗 이어진 토픽 — 같이 떠올려 보세요</p>
              <ul className="space-y-1.5">
                {linked.map((x) => (
                  <li key={x.t} className="flex items-center gap-2">
                    <button
                      onClick={() => onJump(x.t)}
                      className="min-w-0 truncate rounded-lg border border-slate-200 bg-white px-2 py-1 text-left text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {x.read ? "✅ " : ""}
                      {x.t}
                    </button>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {x.why} · {x.rounds}회독
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Link href={explainHref(title)} className="inline-block text-sm font-medium text-brand-700 underline-offset-2 hover:underline">
            📖 토픽 설명(답안지 · 모범답안)으로 가기
          </Link>
        </div>
      </div>

      {/* 아래 단추 */}
      <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <button
            onClick={onPrev}
            disabled={!onPrev}
            className="shrink-0 rounded-xl border border-slate-300 px-3 py-3 text-sm font-semibold text-slate-600 disabled:opacity-30"
          >
            ← 이전
          </button>
          {read ? (
            <>
              <button onClick={onUnread} className="shrink-0 rounded-xl px-2 py-3 text-xs text-slate-400 hover:text-red-500">
                읽음 취소
              </button>
              <button onClick={onNext ?? onClose} className="flex-1 rounded-xl bg-brand-600 px-3 py-3 text-sm font-bold text-white">
                {onNext ? "다음 →" : "지도로 돌아가기"}
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                onRead();
                (onNext ?? onClose)();
              }}
              className="flex-1 rounded-xl bg-brand-600 px-3 py-3 text-sm font-bold text-white"
            >
              ✅ 다 읽었어요{onNext ? " · 다음 →" : ""}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Sec({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="mb-1 text-[11px] font-bold text-brand-700">{label}</p>
      {children}
    </section>
  );
}

function Chips({ items, strong }: { items: string[]; strong?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((k) => (
        <span
          key={k}
          className={`max-w-full rounded-md border px-2 py-0.5 text-[13px] [overflow-wrap:anywhere] ${
            strong ? "border-brand-200 bg-brand-50 font-semibold text-brand-900" : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          {k}
        </span>
      ))}
    </div>
  );
}
