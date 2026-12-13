import DailyClient from "./DailyClient";

/**
 * 매일 5문제 — 1교시형 4 + 2교시형 1(2026-12-13 "암기연습 삭제하고 매일 1교시형 4개 2교시형 1개 풀이로 문제 내주는 메뉴 가자").
 *
 * 쪽은 정적 껍데기다. 문제는 브라우저가 자기 날짜로 /api/daily?d= 에서 그날 몫만 받는다 —
 * 문제은행·답안 자료는 서버에만 남는다(고르는 규칙은 `lib/dailyData.ts`).
 */
export const metadata = { title: "매일 5문제" };

export default function DailyPage() {
  return <DailyClient />;
}
