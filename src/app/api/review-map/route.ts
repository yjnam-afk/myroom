import { NextResponse } from "next/server";
import { reviewMap } from "@/lib/reviewMap";

/** 회독 지도 자료(과목 → 영역 → 분류 → 토픽과 이어진 토픽). 빌드 때 한 번 만드는 정적 응답이다. */
export const dynamic = "force-static";

export function GET() {
  return NextResponse.json(reviewMap(), {
    headers: { "Cache-Control": "public, max-age=600, s-maxage=86400" },
  });
}
