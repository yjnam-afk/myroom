"use client";

import type { ReactNode } from "react";
import { useSessionState } from "@/lib/useSessionState";

/**
 * 141회 대비 예상 100제 — 1교시 · 2교시를 따로 본다(2026-12-28 "141회 대비 예상 100제에 1,2교시 분리는 해줘").
 * 한 화면에 1교시 50문제 아래로 2교시 50문제가 이어져 있어, 2교시를 보려면 50문제를 다 내려가야 했다.
 * 고른 교시는 이 탭에 기억한다(풀이를 보고 뒤로 와도 그 교시 그대로). 두 교시 목록은 서버가 그려서 넘긴다 — 자료를 화면 묶음에 싣지 않는다.
 */
export type PeriodTab = { key: string; label: string; count: number; same: number; note: string; body: ReactNode };

export function PeriodTabs({ tabs }: { tabs: PeriodTab[] }) {
  const [period, setPeriod] = useSessionState<string>("p141-period", tabs[0]?.key ?? "");
  const cur = tabs.find((t) => t.key === period) ?? tabs[0];
  return (
    <div>
      <div className="under-gnb sticky top-[84px] z-[5] -mx-4 mb-4 flex gap-2 border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur xl:top-[57px]">
        {tabs.map((t) => {
          const on = t.key === cur?.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setPeriod(t.key);
                window.scrollTo({ top: 0 });
              }}
              className={`flex-1 rounded-xl border px-3 py-2 text-left transition ${
                on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand-300"
              }`}
            >
              <span className={`block text-[15px] font-bold ${on ? "text-amber-300" : "text-slate-900"}`}>
                {t.label} <span className="text-[12px] font-semibold">{t.count}문제</span>
              </span>
              <span className={`block text-[11px] ${on ? "text-slate-300" : "text-slate-500"}`}>
                {t.note} · 🎯 해설·답안 있는 문제 {t.same}
              </span>
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div key={t.key} hidden={t.key !== cur?.key}>
          {t.body}
        </div>
      ))}
    </div>
  );
}
