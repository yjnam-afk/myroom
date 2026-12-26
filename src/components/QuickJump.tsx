"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { prefetchFor } from "@/lib/links";

/**
 * 이 화면의 영역으로 바로 가는 떠 있는 버튼 — 모든 화면 공통.
 *
 * 2026-11-29 "각 화면마다 각 영역 바로가기 버튼을 플로팅버튼으로 넣으면 편할 것 같다".
 * 정리표·토픽 지도·토픽 설명은 한 화면이 길어 영역(과목·영역 머리·단락)을 찾으려면 한참 내려야 했다.
 *
 * 영역은 화면에서 찾는다: `data-jump="이름"` 을 단 곳이 둘 이상이면 그것만, 아니면 제목(h2·h3)을 쓴다.
 * 새 화면을 만들 때 영역 머리에 data-jump 를 달면 여기에 나온다. 영역이 없는 화면(용어사전·문제은행처럼 거르기만 있는 화면)에는
 * 「맨 위」와 다른 화면 바로가기만 보인다. 퀴즈 화면은 아래 답 단추를 가리지 않게 버튼을 띄우지 않는다.
 */
type Item = { label: string; el: HTMLElement; depth: number };

const visible = (el: HTMLElement) => {
  if (!el.offsetParent && getComputedStyle(el).position !== "fixed") return false;
  const d = el.closest("details");
  return !d || d.open || el.closest("summary") != null;
};
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
/** 제목 글자 — 제목 안에 붙은 배지(중요도·문제 수)는 빼고 제목 자신의 글자만. 없으면 통째로 */
const ownText = (el: HTMLElement) => {
  const own = clean([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" "));
  return own.length >= 2 ? own : clean(el.textContent || "");
};

/** 다른 화면으로 — 위 메뉴와 같은 차례 */
const MENU: [string, string][] = [
  ["/", "🏠 메인"],
  ["/explain", "💡 토픽 설명"],
  ["/answers", "✍️ 모범답안"],
  ["/sheet", "📋 정리표"],
  ["/basics", "🧱 용어사전"],
  ["/commute", "🚇 지하철"],
  ["/p141", "🎯 141회 예상 100제"],
  ["/daily", "🔥 매일 5문제"],
  ["/define", "✍️ 정의 쓰기"],
  ["/frames", "🧩 돌려막기 묶음"],
  ["/exam", "📝 기출문제"],
  ["/bank", "🏦 문제은행"],
  ["/map", "🗺️ 토픽지도"],
];

function collect(): Item[] {
  const main = document.querySelector("main");
  if (!main) return [];
  const marked = [...main.querySelectorAll<HTMLElement>("[data-jump]")].filter(visible);
  let items: Item[];
  if (marked.length >= 2) {
    items = marked.map((el) => ({ label: clean(el.dataset.jump || el.textContent || ""), el, depth: Number(el.dataset.jumpDepth || 0) }));
  } else {
    const heads = [...main.querySelectorAll<HTMLElement>("h2, h3")].filter(visible);
    const h2 = heads.filter((h) => h.tagName === "H2");
    const use = heads.length > 60 && h2.length >= 2 ? h2 : heads;
    const top = use.some((h) => h.tagName === "H2");
    items = use.map((el) => ({ label: ownText(el), el, depth: top && el.tagName === "H3" ? 1 : 0 }));
  }
  const seen = new Set<string>();
  return items
    .filter((x) => x.label.length > 0)
    .filter((x) => (seen.has(x.label) ? false : (seen.add(x.label), true)))
    .slice(0, 140)
    .map((x) => ({ ...x, label: x.label.length > 34 ? x.label.slice(0, 33) + "…" : x.label }));
}

export default function QuickJump() {
  const pathname = usePathname();
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const refresh = useCallback(() => setItems(collect()), []);

  // 화면이 바뀌거나 내용이 늦게 그려질 때(토픽 설명은 받아 와서 그린다) 다시 찾는다
  useEffect(() => {
    setOpen(false);
    refresh();
    const main = document.querySelector("main");
    if (!main) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const mo = new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(refresh, 400);
    });
    mo.observe(main, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      clearTimeout(t);
    };
  }, [pathname, refresh]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (pathname?.endsWith("/quiz")) return null;
  const sections = items.length >= 2 ? items : [];

  const go = (el: HTMLElement) => {
    setOpen(false);
    // 붙어 있는 머리말(메뉴)에 가리지 않게 조금 위에서 멈춘다
    const y = el.getBoundingClientRect().top + window.scrollY - 96;
    window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  };

  return (
    <div ref={box} className="fixed bottom-[4.75rem] right-4 z-20 md:bottom-[5.5rem] md:right-8">
      {open && (
        <div className="absolute bottom-14 right-0 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 bg-brand-50/70 px-3 py-2">
            <span className="text-xs font-bold text-brand-800">📍 이 화면 바로가기</span>
            <button type="button" onClick={() => setOpen(false)} aria-label="닫기" className="text-slate-400 hover:text-slate-600">
              ✕
            </button>
          </div>
          <ul className="max-h-[38vh] overflow-y-auto py-1">
            <li>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="block w-full px-3 py-1.5 text-left text-xs text-slate-400 hover:bg-slate-50"
              >
                ↑ 맨 위
              </button>
            </li>
            {sections.map((it, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => go(it.el)}
                  className={`block w-full truncate py-1.5 pr-3 text-left hover:bg-brand-50 hover:text-brand-700 ${
                    it.depth ? "pl-7 text-xs text-slate-500" : "pl-3 text-[13px] font-medium text-slate-700"
                  }`}
                >
                  {it.label}
                </button>
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-x-1 border-t border-slate-100 bg-slate-50/70 p-1.5">
            {MENU.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                prefetch={prefetchFor(href)}
                onClick={() => setOpen(false)}
                className={`truncate rounded-lg px-2 py-1.5 text-xs hover:bg-white hover:text-brand-700 ${
                  (href === "/" ? pathname === "/" : pathname?.startsWith(href)) ? "font-bold text-brand-700" : "text-slate-600"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          if (!open) refresh();
          setOpen((v) => !v);
        }}
        aria-label="이 화면 영역 바로가기"
        aria-expanded={open}
        className="grid h-11 w-11 place-items-center rounded-full border-2 border-amber-300 bg-brand-700 text-lg text-white shadow-lg transition hover:bg-brand-800"
      >
        {open ? "✕" : "☰"}
      </button>
    </div>
  );
}
