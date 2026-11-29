"use client";

import { useEffect, useState } from "react";

/**
 * 눈 내리기 — 크리스마스 꾸밈(2026-11-29). 화면 위에 작고 옅은 눈송이가 떨어진다(누를 수 없다).
 * 공부할 때 거슬리면 끌 수 있다(아래 「❄️ 눈 끄기」 — 이 브라우저에 적어 둔다). 「움직임 줄이기」를 켠 기기에서는 안 내린다.
 */
const KEY = "xmas-snow";
const FLAKES = 26;
// 눈송이마다 자리·크기·빠르기를 차례 번호로 정한다(무작위를 쓰면 서버 그림과 달라진다)
const flake = (i: number) => {
  const r = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280;
  return {
    left: `${(r(1) * 100).toFixed(2)}%`,
    fontSize: `${(8 + r(2) * 9).toFixed(1)}px`,
    animationDuration: `${(11 + r(3) * 13).toFixed(1)}s`,
    animationDelay: `${(-r(4) * 24).toFixed(1)}s`,
    ["--drift" as string]: `${(-30 + r(5) * 60).toFixed(0)}px`,
  } as React.CSSProperties;
};

export default function Snow() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(KEY) === "off") setOn(false);
    } catch {
      /* 저장소가 막혀 있으면 그냥 내린다 */
    }
  }, []);
  const toggle = () => {
    setOn((v) => {
      try {
        window.localStorage.setItem(KEY, v ? "off" : "on");
      } catch {
        /* 못 적어도 이번 화면에서는 꺼진다 */
      }
      return !v;
    });
  };
  return (
    <>
      {on && (
        <div className="xmas-snow" aria-hidden>
          {Array.from({ length: FLAKES }, (_, i) => (
            <i key={i} style={flake(i)}>
              {i % 3 === 0 ? "❄" : "•"}
            </i>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={toggle}
        className="mx-auto mt-3 block rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-[11px] text-slate-500 hover:border-brand-300 hover:text-brand-700"
      >
        {on ? "❄️ 눈 끄기" : "❄️ 눈 내리기"}
      </button>
    </>
  );
}
