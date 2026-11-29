"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 화면을 떠났다 돌아와도 남는 상태 — 이 탭(sessionStorage)에 적어 둔다.
 *
 * 2026-11-29 "토픽지도에서 뒤로가기할 때 자꾸 처음 화면으로 이동" — 지도에서 과목을 고르고 토픽을 눌러 설명으로 갔다가
 * 뒤로 오면 과목·펼친 가지·고른 토픽이 모두 처음으로 돌아가 있었다(화면 상태가 useState 뿐이라 다시 그려질 때 사라진다).
 * 스크롤 자리는 NavDepth 가 주소마다 되돌리므로 여기서는 상태만 되살린다.
 *
 * 첫 그림은 서버가 그린 것과 같아야 해서 init 으로 그리고, 화면에 붙은 뒤에 적어 둔 값으로 바꾼다. Set 도 담을 수 있다.
 */
type Packed = { __set: unknown[] };
const pack = (v: unknown): unknown => (v instanceof Set ? ({ __set: [...v] } as Packed) : v);
const unpack = (v: unknown): unknown =>
  v && typeof v === "object" && Array.isArray((v as Packed).__set) ? new Set((v as Packed).__set) : v;

export function useSessionState<T>(key: string, init: T): [T, (v: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(init);
  const restored = useRef(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(key);
      if (raw != null) setValue(unpack(JSON.parse(raw)) as T);
    } catch {
      /* 저장소가 막혀 있으면 그냥 처음 상태로 */
    }
    restored.current = true;
  }, [key]);

  useEffect(() => {
    if (!restored.current) return;
    try {
      window.sessionStorage.setItem(key, JSON.stringify(pack(value)));
    } catch {
      /* 못 적어도 화면은 그대로 쓴다 */
    }
  }, [key, value]);

  return [value, setValue];
}
