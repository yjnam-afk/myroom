import { NextResponse } from "next/server";
import { AIConfigError } from "@/lib/ai";
import type { ExamPeriod } from "@/lib/prompts";

/** AI 라우트(/api/answer · story · grade · hint)의 실패 응답 — AI 설정·한도 문제는 503, 나머지는 500 */
export function aiErrorResponse(err: unknown, fallback: string) {
  return NextResponse.json({ error: err instanceof Error ? err.message : fallback }, { status: err instanceof AIConfigError ? 503 : 500 });
}
/** 요청의 교시 — 「2교시」가 아니면 1교시로 본다 */
export const examPeriodOf = (period: unknown): ExamPeriod => (period === "2교시" ? "2교시" : "1교시");
