"use client";

/** 지하철 퀴즈의 배우기 카드(한 걸음에 한 장)와 아래 범위 고르기 — 그리기만 한다 */
import type { QuizTopic } from "@/lib/quizData";
import { type LearnKind, type Pri, PRI_LABEL, learnTable } from "./quizLogic";

export function Bold({ text }: { text: string }) {
  const parts = text.split("**");
  return <>{parts.map((p, i) => (i % 2 ? <strong key={i} className="text-slate-900">{p}</strong> : <span key={i}>{p}</span>))}</>;
}

/** 배우기 카드 — 한 걸음에 한 장. 앞의 두 장은 처음 보는 사람용 풀이, 뒤의 두 장은 교재 그대로 */
export function Study({ t, step }: { t: QuizTopic; step: LearnKind }) {
  if (step === "term")
    return (
      <div className="space-y-3">
        {t.why && (
          <div className="border-l-4 border-amber-300 pl-3">
            <p className="text-xs font-bold text-amber-700">왜 있나</p>
            <p className="text-[16px] leading-8 text-slate-800">{t.why}</p>
          </div>
        )}
        {t.terms.length > 0 && (
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <p className="text-xs font-bold text-slate-500">먼저 알아둘 말</p>
            <ul className="mt-1 space-y-1.5">
              {t.terms.map(([w, m]) => (
                <li key={w} className="text-[15px] leading-7 text-slate-700">
                  <span className="font-semibold text-slate-900">{w}</span> <span className="text-slate-400">·</span> {m}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  if (step === "order")
    return (
      <div className="border-l-4 border-sky-300 pl-3">
        <p className="text-xs font-bold text-sky-700">어떻게 돌아가나</p>
        <ol className="mt-0.5 space-y-2">
          {t.how.map((h, i) => (
            <li key={i} className="flex gap-2 text-[16px] leading-8 text-slate-800">
              <span className="mt-[7px] h-[18px] w-[18px] shrink-0 rounded-full bg-sky-100 text-center text-[11px] font-bold leading-[18px] text-sky-700">{i + 1}</span>
              <span>{h}</span>
            </li>
          ))}
        </ol>
        {t.ex && (
          <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-[15px] leading-7 text-slate-700">
            <span className="mr-1.5 text-xs font-bold text-sky-700">예</span>
            {t.ex}
          </p>
        )}
      </div>
    );
  if (step === "def")
    return (
      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-500">교재 정의 — 시험지에 쓰는 문장</p>
        <p className="text-[17px] leading-8 text-slate-800">
          <Bold text={t.def} />
        </p>
        {t.concepts.map((c) => (
          <p key={c.name} className="text-[15px] leading-7 text-slate-700">
            <span className="font-semibold text-slate-900">{c.name}</span> — {c.def}
          </p>
        ))}
        {t.features.length > 0 && (
          <p className="flex flex-wrap items-center gap-1.5 text-[15px] text-slate-700">
            <span className="text-xs font-bold text-slate-500">특징</span>
            {t.features.map((f) => (
              <span key={f} className="rounded-full bg-slate-100 px-2.5 py-0.5">{f}</span>
            ))}
          </p>
        )}
      </div>
    );
  const tb = learnTable(t);
  return (
    <div>
      <p className="text-[15px] font-bold text-brand-800">{tb.caption}</p>
      {tb.gloss && <p className="mt-0.5 text-[14px] leading-6 text-slate-500">{tb.gloss}</p>}
      <ul className="mt-2 space-y-1.5">
        {tb.items.map((it) => (
          <li key={it.name} className="text-[16px] leading-7 text-slate-800">
            {it.group && <span className="mr-1 rounded bg-slate-100 px-1.5 py-0.5 text-[12px] text-slate-500">{it.group}</span>}
            <span className="font-semibold text-slate-900">{it.name}</span>
            {it.desc && (
              <>
                <span className="text-slate-400"> — </span>
                {it.desc}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Controls({ pri, onPri, onReset }: { pri: Pri; onPri: (p: Pri) => void; onReset: () => void }) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <span>새 토픽 범위</span>
      {(Object.keys(PRI_LABEL) as Pri[]).map((p) => (
        <button key={p} type="button" onClick={() => onPri(p)} className={`rounded-full border px-3 py-1 ${p === pri ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600"}`}>
          {PRI_LABEL[p]}
        </button>
      ))}
      <button type="button" onClick={onReset} className="ml-auto text-slate-400 underline decoration-slate-200 underline-offset-2">
        처음부터 다시
      </button>
    </div>
  );
}

