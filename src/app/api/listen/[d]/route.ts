import { NextResponse } from "next/server";
import { DOMAINS } from "@/lib/domains";
import { listenTopics } from "@/lib/listenData";

/**
 * 「🎧 듣기」 화면이 과목을 고를 때 받는 그 과목의 토픽 재료.
 * 빌드 때 과목마다 한 번 만들어지는 정적 응답이다 — 자료가 바뀌면 다음 배포에 반영된다.
 */
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return DOMAINS.map((d) => ({ d: d.code }));
}

export function GET(_: Request, { params }: { params: { d: string } }) {
  return NextResponse.json(listenTopics(params.d), {
    headers: { "Cache-Control": "public, max-age=600, s-maxage=86400" },
  });
}
