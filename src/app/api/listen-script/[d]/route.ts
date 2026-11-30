import { NextResponse } from "next/server";
import { DOMAINS } from "@/lib/domains";
import { listenScript } from "@/lib/listenScript";

/**
 * 듣기 대본 — 과목 하나의 토픽마다 두 목소리가 읽는 글(풀이 · 정리). 소리 파일을 만드는 스크립트(scripts/listen-audio)와 듣기 화면의 글 보기가 같이 쓴다.
 * 빌드 때 과목마다 한 번 만들어지는 정적 응답이다.
 */
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return DOMAINS.map((d) => ({ d: d.code }));
}

export function GET(_: Request, { params }: { params: { d: string } }) {
  return NextResponse.json(listenScript(params.d), {
    headers: { "Cache-Control": "public, max-age=600, s-maxage=86400" },
  });
}
