"use client";

import { useEffect, useState } from "react";

/**
 * 오류 화면(error.tsx · global-error.tsx)이 같이 쓴다.
 * 새 배포로 옛 JS 조각이 사라져 생기는 ChunkLoadError 는 오류 화면 대신 한 번 새로고침해 최신 빌드로 되돌린다.
 * 10초 안에 또 나면(새로고침이 소용없는 경우) 새로고침하지 않고 안내를 보이게 한다.
 * @returns isChunk — 조각 오류인가 · reloading — 지금 새로고침하는 중인가(그동안만 화면을 비운다)
 */
export function useChunkReload(error: Error | undefined): { isChunk: boolean; reloading: boolean } {
  const isChunk = /ChunkLoadError|Loading chunk|Loading CSS chunk|dynamically imported module|Failed to fetch/i.test(`${error?.name} ${error?.message}`);
  const [reloading, setReloading] = useState(false);
  useEffect(() => {
    if (!isChunk) return;
    const key = "chunk-reload-at";
    let last = 0;
    try {
      last = Number(sessionStorage.getItem(key) || "0");
    } catch {
      /* 저장소 차단 환경 */
    }
    const now = Date.now();
    if (now - last <= 10000) return; // 새로고침 되풀이 막기
    try {
      sessionStorage.setItem(key, String(now));
    } catch {
      /* 무시 */
    }
    setReloading(true);
    window.location.reload();
  }, [isChunk]);
  return { isChunk, reloading };
}
