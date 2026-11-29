"use client";

import { useEffect } from "react";

/**
 * 위 메뉴(머리말)를 읽어 내려갈 때 숨기고, 위로 되돌아올 때 다시 보인다
 * (2026-11-29 "gnb는 스크롤을 올릴땐 숨기고 내릴땐 보이고").
 *
 * `<html data-gnb="hide">` 만 붙였다 뗀다 — 실제 움직임은 globals.css 의 `.gnb` · `.under-gnb`.
 * 머리말 바로 아래에 붙어 있는 줄(정리표·모범답안의 거르기 줄 등)은 `.under-gnb` 를 달아 같이 올라가게 한다.
 */
export default function GnbHide() {
  useEffect(() => {
    const root = document.documentElement;
    let last = window.scrollY;
    let run = 0; // 같은 방향으로 이어서 움직인 거리
    const on = () => {
      const y = window.scrollY;
      const d = y - last;
      last = y;
      if (y < 90) {
        run = 0;
        delete root.dataset.gnb;
        return;
      }
      if (d === 0) return;
      if (d > 0 !== run > 0) run = 0;
      run += d;
      // 손이 조금 떨린 정도로는 바뀌지 않게 — 내려갈 때 28px, 올라올 때 14px
      if (run > 28) root.dataset.gnb = "hide";
      else if (run < -14) delete root.dataset.gnb;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      delete root.dataset.gnb;
    };
  }, []);
  return null;
}
