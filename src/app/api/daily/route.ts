import { NextRequest, NextResponse } from "next/server";
import { dailySet } from "@/lib/dailyData";

/**
 * 매일 5문제 — 그날 몫(1교시형 4 + 2교시형 1, 바꿔 풀 문제 3). 화면(`/daily`)이 보는 사람 기기의 날짜로 부른다.
 * 날짜가 같으면 응답이 같아 CDN 에 하루치로 남는다(배포하면 비워진다 — 문제은행·답안이 바뀌면 묶음도 달라질 수 있다).
 */
export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  const d = (req.nextUrl.searchParams.get("d") || "").trim();
  const set = dailySet(d);
  if (!set) return NextResponse.json(null, { status: 400 });
  return NextResponse.json(set, {
    headers: { "Cache-Control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=86400" },
  });
}
