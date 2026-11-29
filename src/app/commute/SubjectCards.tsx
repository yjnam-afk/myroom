"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { loadStore, tally, today, type Store } from "./quizStore";

/** 과목 카드 — 누르면 퀴즈. 기록(외움·익히는 중·오늘 다시 볼 것)은 브라우저에서 읽어 채운다 */
export default function SubjectCards({ subjects }: { subjects: { code: string; label: string; ids: string[] }[] }) {
  const [store, setStore] = useState<Store | null>(null);
  useEffect(() => setStore(loadStore()), []);
  const day = today();
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {subjects.map((s) => {
        const n = s.ids.length;
        const t = store ? tally(store[s.code], s.ids, day) : null;
        return (
          <div key={s.code} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <Link href={`/commute/${s.code}/quiz`} className="block">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-lg font-bold text-slate-900">{s.label}</span>
                <span className="shrink-0 text-xs text-slate-400">{n}토픽</span>
              </div>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-100">
                {t && <div className="bg-emerald-500" style={{ width: `${(t.done / n) * 100}%` }} />}
                {t && <div className="bg-brand-400" style={{ width: `${(t.learning / n) * 100}%` }} />}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                {t ? (
                  <>
                    외움 <b className="text-emerald-600">{t.done}</b> · 익히는 중 <b className="text-brand-700">{t.learning}</b>
                    {t.due > 0 && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-700">오늘 다시 볼 것 {t.due}</span>}
                  </>
                ) : (
                  " "
                )}
              </p>
              <p className="mt-2 rounded-xl bg-slate-900 py-2.5 text-center text-sm font-bold text-white">{t && t.done + t.learning > 0 ? "이어서 풀기 →" : "퀴즈 시작 →"}</p>
            </Link>
            <Link href={`/commute/${s.code}`} className="mt-2 block text-center text-xs text-slate-500 hover:underline">
              📖 읽기 · 🔁 주입식 듣기
            </Link>
          </div>
        );
      })}
    </div>
  );
}
