import { NextResponse } from "next/server";
import { defineItems } from "@/lib/defineData";
import { DOMAINS } from "@/lib/domains";

/** 과목 하나의 정의 쓰기 목록(토픽마다 답안지용 정의·교재 정의·특징·키워드). 빌드 때 과목마다 한 번 만드는 정적 응답이다. */
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return [...DOMAINS.map((d) => ({ code: d.code })), { code: "INDEX" }];
}

export function GET(_req: Request, { params }: { params: { code: string } }) {
  // INDEX = 과목마다 토픽 수(과목 줄의 「끝낸 묶음 / 전체 묶음」에 쓴다)
  const body =
    params.code === "INDEX" ? Object.fromEntries(DOMAINS.map((d) => [d.code, defineItems(d.code).length])) : defineItems(params.code);
  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, max-age=600, s-maxage=86400" },
  });
}
