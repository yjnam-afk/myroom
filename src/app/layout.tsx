import type { Metadata } from "next";
import Link from "next/link";
import GnbHide from "@/components/GnbHide";
import NavDepth from "@/components/NavDepth";
import DeployBanner from "@/components/DeployBanner";
import ScrollTop from "@/components/ScrollTop";
import QuickJump from "@/components/QuickJump";
import "./globals.css";

export const metadata: Metadata = {
  // TODO: Vercel 배포 후 실제 주소로 변경
  metadataBase: new URL("https://myroom.vercel.app"),
  title: "나의 공간",
  description:
    "기술사 답안은 '소설'이다 — 내 페이스대로 키워드 암기 훈련과 답안 쓰기를 훈련하는 나만의 정보관리기술사 학습 공간",
  openGraph: {
    title: "나의 공간",
    description:
      "기술사 답안은 소설이다 ✍️ 암기 훈련 + 키워드 답안쓰기 — 나만의 학습 아지트",
    siteName: "나의 공간",
    images: [{ url: "/api/og", width: 1200, height: 630 }],
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>
        <header className="gnb sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
          {/*
            메뉴는 화면이 좁아도 숨기지 않는다. 예전에는 xl 아래에서 nav 를 통째로
            감춰서 휴대폰에서는 로고 말고 메인으로 갈 길이 없었다.
            좁으면 아래 줄로 내려가 가로 스크롤한다.
          */}
          <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-2 xl:flex-row xl:items-center xl:justify-between xl:py-3">
            <Link href="/" prefetch={false} className="flex items-center gap-2 whitespace-nowrap font-bold text-slate-900 shrink-0">
              <span className="grid h-8 w-8 place-items-center rounded-2xl bg-gradient-to-b from-brand-800 via-brand-600 to-orange-400 text-base shadow-sm">
                🌅
              </span>
              나의 공간
              <span className="rounded-full bg-slate-900 px-2 py-[2px] text-xs font-black text-amber-300">2027 합격의 해</span>
            </Link>
            {/* 무거운 쪽(홈·모범답안·정리표·용어사전·기출문제·문제은행·토픽지도)은 미리 받지 않는다 — lib/links.ts 의 prefetchFor 설명 참고 */}
            <nav className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 text-sm font-medium text-slate-600 xl:gap-4 xl:overflow-visible xl:pb-0">
              <Link href="/" prefetch={false} className="shrink-0 hover:text-brand-600 xl:hidden">🏠 메인</Link>
              <Link href="/explain" className="shrink-0 hover:text-brand-600">💡 토픽 설명</Link>
              <Link href="/answers" prefetch={false} className="shrink-0 hover:text-brand-600">✍️ 모범답안</Link>
              <Link href="/sheet" prefetch={false} className="shrink-0 hover:text-brand-600">📋 정리표</Link>
              <Link href="/basics" prefetch={false} className="shrink-0 hover:text-brand-600">🧱 용어사전</Link>
              <Link href="/commute" className="shrink-0 hover:text-brand-600">🚇 지하철</Link>
              <Link href="/daily" className="shrink-0 font-bold text-brand-700 hover:text-brand-600">🔥 매일 5문제</Link>
              <Link href="/define" className="shrink-0 font-bold text-brand-700 hover:text-brand-600">✍️ 정의 쓰기</Link>
              <Link href="/exam" prefetch={false} className="shrink-0 hover:text-brand-600">📝 기출문제</Link>
              <Link href="/bank" prefetch={false} className="shrink-0 hover:text-brand-600">🏦 문제은행</Link>
              <Link href="/map" prefetch={false} className="shrink-0 hover:text-brand-600">🗺️ 토픽지도</Link>
            </nav>
          </div>
          {/* 해돋이 줄 — globals.css 의 .ny-dawn */}
          <div className="ny-dawn" aria-hidden />
        </header>
        <GnbHide />
        <NavDepth />
        <DeployBanner />
        <main className="mx-auto max-w-5xl px-4 py-8">
          {children}
        </main>
        <footer className="mx-auto max-w-5xl px-4 py-10 text-center text-xs text-slate-400">
          <div className="mb-1 text-sm font-bold text-slate-600">2027 = 합격의 해. 이번이 아니면 없다.</div>
          나의 공간 · 정보관리기술사 학습 · AI 응답은 참고용이며 실제 채점 기준과 다를 수 있습니다.
        </footer>
        <QuickJump />
        <ScrollTop />
      </body>
    </html>
  );
}
