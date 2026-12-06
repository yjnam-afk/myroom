import { NextResponse } from "next/server";
import { reviewCards } from "@/lib/reviewMap";
import { DOMAINS } from "@/lib/domains";

/** 과목 하나의 회독 카드(정의·특징·키워드·표 항목). 빌드 때 과목마다 한 번 만드는 정적 응답이다. */
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return DOMAINS.map((d) => ({ code: d.code }));
}

export function GET(_req: Request, { params }: { params: { code: string } }) {
  return NextResponse.json(reviewCards(params.code), {
    headers: { "Cache-Control": "public, max-age=600, s-maxage=86400" },
  });
}
