"use client";

import { useChunkReload } from "@/lib/useChunkReload";

/**
 * 라우트 에러 바운더리.
 * - 새 배포로 옛 JS 청크가 사라져 생기는 ChunkLoadError(페이지 이동 시 흔함)는
 *   "에러 화면"을 보이지 않고 조용히 새로고침해 최신 빌드로 복구한다.
 * - 그 외 에러는 부드러운 안내 + 다시 시도 버튼.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { isChunk, reloading } = useChunkReload(error);

  // 리로드가 진행 중일 때만 잠깐 비운다. 리로드가 막힌 경우엔 아래 안내가 뜬다.
  if (isChunk && reloading) return null;

  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <div className="text-4xl">📘</div>
      <h2 className="mt-3 text-lg font-bold text-slate-800">
        앗, 잠깐 문제가 생겼어요
      </h2>
      <p className="mt-2 text-sm text-slate-500">
        일시적인 오류예요. 다시 시도하면 대부분 해결됩니다.
      </p>
      <p className="mt-2 break-all text-xs text-slate-400">
        {error?.name}: {error?.message}
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <button
          onClick={() => reset()}
          className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
        >
          다시 시도
        </button>
        <button
          onClick={() => (window.location.href = "/")}
          className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          홈으로
        </button>
      </div>
    </div>
  );
}
