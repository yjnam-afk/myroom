import DefineClient from "./DefineClient";

/**
 * 정의 쓰기 — 과목마다 하루 10개(2026-12-13 "정의 쓰기도 매일 10개 도메인별로").
 * 쪽은 정적 껍데기고, 과목을 고르면 그 과목 목록만 /api/define/{과목} 에서 받는다(고르는 차례는 `lib/defineData.ts`).
 */
export const metadata = { title: "정의 쓰기" };

export default function DefinePage() {
  return <DefineClient />;
}
