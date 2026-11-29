"use client";

import { prefetchFor } from "@/lib/links";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { canGoBack } from "@/components/NavDepth";

export function PageHeader({
  title,
  desc,
  up,
}: {
  title: string;
  desc: string;
  /**
   * 이 화면이 속한 목록으로 가는 링크(토픽 설명 → 토픽 지도 등).
   * 「뒤로」는 바로 앞 페이지, 「홈」은 메인이라 목록으로 갈 길이 없었다.
   */
  up?: { href: string; label: string }[];
}) {
  const router = useRouter();
  /**
   * 이전 페이지로 돌아간다(설명→데일리계획 등).
   * 앱 안에서 한 번도 이동하지 않았으면(외부 링크로 바로 진입) 홈으로 보낸다.
   * history.length 를 쓰면 검색·메신저를 타고 들어온 경우 앱 밖으로 나가버린다.
   */
  function goBack() {
    if (canGoBack()) {
      router.back();
    } else {
      router.push("/");
    }
  }
  return (
    <div className="mb-6">
      <div className="flex items-center gap-3 text-sm">
        <button
          onClick={goBack}
          className="text-brand-600 hover:underline"
        >
          ← 뒤로
        </button>
        <Link href="/" prefetch={false} className="text-slate-400 hover:text-brand-600">
          홈
        </Link>
        {(up ?? []).map((u) => (
          <Link
            key={u.href}
            href={u.href}
            prefetch={prefetchFor(u.href)}
            className="rounded-full border border-slate-200 px-2 py-[2px] text-xs text-slate-500 hover:border-brand-400 hover:text-brand-700"
          >
            {u.label}
          </Link>
        ))}
      </div>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">{title}</h1>
      <div className="xmas-cane mt-1.5" aria-hidden />
      <p className="mt-1 text-sm text-slate-500">{desc}</p>
    </div>
  );
}

export function Spinner({ label = "AI가 생성 중입니다…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-slate-500">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
      {label}
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      <p className="font-semibold">오류가 발생했습니다</p>
      <p className="mt-1 whitespace-pre-wrap">{message}</p>
    </div>
  );
}

export function Button({
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={
        "rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50 " +
        (props.className || "")
      }
    >
      {children}
    </button>
  );
}
