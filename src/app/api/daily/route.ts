import { NextRequest, NextResponse } from "next/server";
import { dailySet, dailyDomains } from "@/lib/dailyData";

/**
 * 매일 5문제 — `?c=과목코드&i=묶음번호` 는 그 과목의 i번째 묶음(1교시형 4 + 2교시형 1, 바꿔 풀 문제 3),
 * 인자가 없으면 과목 목록(과목마다 묶음 수). 같은 주소면 응답이 같아 CDN 에 남는다(배포하면 비워진다).
 */
export const dynamic = "force-dynamic";

const CACHE = { "Cache-Control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=86400" };

export function GET(req: NextRequest) {
  const c = (req.nextUrl.searchParams.get("c") || "").trim();
  if (!c) return NextResponse.json({ domains: dailyDomains() }, { headers: CACHE });
  const raw = (req.nextUrl.searchParams.get("i") || "").trim();
  const set = /^\d{1,6}$/.test(raw) ? dailySet(c, Number(raw)) : null;
  if (!set) return NextResponse.json(null, { status: 400 });
  return NextResponse.json(set, { headers: CACHE });
}
