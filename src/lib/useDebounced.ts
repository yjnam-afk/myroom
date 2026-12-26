"use client";

import { useEffect, useState } from "react";

/** 입력이 멈춘 뒤 ms 지나서 따라오는 값 — 검색어처럼 글자마다 무거운 계산이 도는 곳에 쓴다. 비우면 바로 따라온다 */
export function useDebounced<T>(value: T, ms = 220): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    if (!value) {
      setV(value);
      return;
    }
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
