"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ReviewItem, loadReview, getItem } from "@/lib/storage";
import { loadStats, loadNotes } from "@/lib/notes";
import { loadSession } from "@/lib/session";
import { CoachPlan, buildPlan } from "@/lib/coach";
import { recordPlanRounds, reviewTopicIdFor } from "@/lib/planRounds";
import {
  TodayPlan,
  planForToday,
  loadDone,
  saveDone,
  doneKey,
} from "@/data/curriculum";
import { subnoteByTopicId, subnoteByTitle } from "@/data/textbookSubnotes";
import { explainHref, prefetchFor } from "@/lib/links";
import PriorityBadge from "@/components/PriorityBadge";

const menuGroups = [
  {
    group: "🧠 1단계 · 키워드 암기 (소설의 재료)",
    items: [
      {
        href: "/commute",
        emoji: "🚇",
        title: "지하철 모드 (퀴즈로 외우기)",
        desc: "짧게 읽고 방금 읽은 것만 한 문제 · 배운 토픽은 며칠 뒤 다시 물음 · 통신 약해도 OK",
        color: "from-slate-500 to-gray-600",
      },
    ],
  },
  {
    group: "✍️ 2단계 · 문제 풀기",
    items: [
      {
        href: "/daily",
        emoji: "🔥",
        title: "매일 5문제",
        desc: "하루 1교시형 4 + 2교시형 1 — 쓰고 나서 해설·모범답안으로 풀이",
        color: "from-slate-800 to-slate-950",
      },
      {
        href: "/exam",
        emoji: "📜",
        title: "기출문제",
        desc: "실제 기출문제로 답안 연습 (회차·교시별)",
        color: "from-amber-500 to-yellow-600",
      },
      {
        href: "/bank",
        emoji: "🏦",
        title: "문제은행",
        desc: "교시·문항 수 선택 → 기출·모의·셀테에서 랜덤 출제",
        color: "from-brand-600 to-brand-800",
      },
    ],
  },
  {
    group: "📚 보조 · 개념 이해 · 복습",
    items: [
      {
        href: "/map",
        emoji: "🗺️",
        title: "토픽 지도",
        desc: "서로 연관된 토픽을 묶음으로 모아 한눈에",
        color: "from-brand-600 to-brand-800",
      },
      {
        href: "/explain",
        emoji: "💡",
        title: "토픽 설명",
        desc: "교재 슬라이드·답안지 템플릿·학습 카드로 이해",
        color: "from-amber-500 to-amber-600",
      },
      {
        href: "/sheet",
        emoji: "📋",
        title: "토픽 정리표",
        desc: "도메인별 토픽 정의·키워드·출제 이력을 한 표로",
        color: "from-emerald-500 to-emerald-700",
      },
      {
        href: "/review",
        emoji: "🔁",
        title: "회독 관리",
        desc: "망각곡선 간격으로 오늘 복습 추천",
        color: "from-brand-500 to-brand-600",
      },
    ],
  },
];

export default function Home() {
  const [review, setReview] = useState<Record<string, ReviewItem>>({});
  const [plan, setPlan] = useState<CoachPlan | null>(null);
  const [userName, setUserName] = useState("");

  // 심화반 커리큘럼 — 오늘의 토픽(내가 정한 계획)
  const [today, setToday] = useState<TodayPlan | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());

  useEffect(() => {
    setToday(planForToday());
    setDone(loadDone());
  }, []);

  /**
   * 오늘 토픽 완료 체크.
   * 체크를 켜면 그 토픽을 ★회독 1회★로도 기록한다 — 계획대로 공부했는데 회독
   * 관리가 비어 있던 문제를 여기서 잇는다. 체크를 풀어도 회독은 되돌리지 않는다.
   */
  function toggleDone(key: string, t?: { title: string; topicId?: string }) {
    const next = new Set(done);
    const turningOn = !next.has(key);
    turningOn ? next.add(key) : next.delete(key);
    setDone(next);
    saveDone(next);
    if (turningOn && t) {
      recordPlanRounds([{ key, title: t.title, topicId: t.topicId }]);
      setReview(loadReview());
    }
  }

  useEffect(() => {
    const refresh = () => {
      const rev = loadReview();
      const st = loadStats();
      const notes = loadNotes();
      setReview(rev);
      // 코치는 회독·오답·퀴즈 기록만 보고 오늘 할 일을 추천한다(토픽 자동 배정 없음).
      setPlan(buildPlan(rev, notes, st, Date.now()));
      setUserName(loadSession()?.name || "");
    };
    refresh();
    // 계정 동기화가 끝나면 코치를 다시 계산(다른 기기 진도 반영)
    window.addEventListener("progress-synced", refresh);
    return () => window.removeEventListener("progress-synced", refresh);
  }, []);

  return (
    <div>
      {/* 메인 히어로 — 2027 합격의 해(2026-12-13 "2027년 합격의 해임을 강조 / 메인 히어로도 다 바꿔 / 목숨걸어라 식의 자극적인 말로") */}
      <section className="ny-hero relative mb-6 overflow-hidden rounded-[2rem] p-5 text-white shadow-xl ring-1 ring-black/40 sm:p-9">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-amber-400 px-3 py-1 text-[11px] font-black tracking-wide text-slate-950">
            정보관리기술사 · 2027 합격의 해
          </span>
          <YearCount />
        </div>

        <div className="mt-3 flex items-end gap-3 sm:mt-4">
          <span className="ny-year" aria-hidden>
            2027
          </span>
          <span className="ny-seal mb-2 sm:mb-5" aria-hidden>
            합격
          </span>
        </div>

        <h1 className="mt-1 text-[26px] font-black leading-[1.15] tracking-tight text-white sm:text-5xl">
          {userName ? <>{userName}, </> : null}
          이번이 아니면 <span className="ny-strike">없다.</span>
        </h1>
        <Shout />

        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-md border border-amber-300/40 bg-black/30 px-2.5 py-1.5 text-amber-200">변명 금지</span>
          <span className="rounded-md border border-amber-300/40 bg-black/30 px-2.5 py-1.5 text-amber-200">오늘 분량 미루기 금지</span>
          <span className="rounded-md border border-amber-300/40 bg-black/30 px-2.5 py-1.5 text-amber-200">안 써 본 건 모르는 것</span>
        </div>

        {/* 개인화 코치 — 오늘 할 일 */}
        <div className="mt-5 rounded-2xl border border-white/15 bg-black/45 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-black tracking-widest text-amber-300">오늘 안 하면 내일도 안 한다</p>
          <p className="mt-1 text-sm font-bold text-white sm:text-base">
            {plan ? plan.headline : "오늘 할 일부터 끝내라."}
          </p>
          {plan?.subline && <p className="mt-1 text-xs leading-relaxed text-slate-300">{plan.subline}</p>}
          {plan?.primary && (
            <Link
              href={plan.primary.href}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-black text-slate-950 shadow-lg transition hover:bg-amber-300"
            >
              지금 당장 시작한다 →
            </Link>
          )}
        </div>
      </section>


      {/* 오늘의 토픽 — 심화반 커리큘럼(내가 정한 계획)에서 가져온다 */}
      {today && (
        <div className="mb-6 rounded-2xl border-2 border-brand-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex flex-wrap items-center gap-x-1 text-base font-extrabold text-slate-800 sm:text-sm sm:font-bold">
              🗓️ 오늘의 토픽{" "}
              <span className="text-brand-500">
                · {today.dayName}요일 · {today.day.label}
              </span>
              {!today.isToday && (
                <span
                  className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500"
                  title="오늘 날짜가 계획에 없어 가장 가까운 학습일을 보여줍니다"
                >
                  {today.date} 분량
                </span>
              )}
            </h2>
          </div>

          {today.day.kind === "study" ? (
            <>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                <span className="text-xs font-semibold text-slate-500">
                  체크하면 회독 1회로 쌓여요 ·{" "}
                  {today.day.topics.filter((t) => done.has(doneKey(today.week.start, t.title))).length}/
                  {today.day.topics.length} 완료
                </span>
                <span className="hidden text-[11px] text-slate-400 sm:inline">
                  중요도 <b className="text-red-600">상★★★</b>{" "}
                  <b className="text-blue-600">중★★</b>{" "}
                  <b className="text-slate-500">하★</b>
                </span>
              </div>
              <ol className="space-y-2">
                {today.day.topics.map((t, i) => {
                  const checked = done.has(doneKey(today.week.start, t.title));
                  // 교재 원본 서브노트가 있으면 AI 없이 바로 볼 수 있다
                  const sub =
                    subnoteByTopicId(t.topicId) || subnoteByTitle(t.title);
                  // 체크가 회독으로 쌓인 횟수 — 회독 관리와 같은 값이다.
                  const rid = reviewTopicIdFor(t.title, t.topicId);
                  const rounds = rid ? getItem(review, rid).rounds : 0;
                  return (
                    // 폰 화면: 제목 줄(체크·중요도·제목)과 버튼 줄을 나눠 제목이
                    // truncate 로 잘리지 않게 한다. sm 이상에서는 기존처럼 한 줄.
                    <li
                      key={t.title}
                      className={`flex flex-wrap items-center gap-x-2 gap-y-2 rounded-lg border p-2.5 sm:flex-nowrap sm:p-2 ${
                        checked
                          ? "border-amber-200 bg-amber-50"
                          : "border-slate-100 bg-slate-50"
                      }`}
                    >
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-200 text-[11px] font-bold tabular-nums text-slate-500">
                        {i + 1}
                      </span>
                      <button
                        onClick={() =>
                          toggleDone(doneKey(today.week.start, t.title), t)
                        }
                        aria-label="완료"
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-md border text-sm font-bold transition sm:h-6 sm:w-6 sm:text-xs ${
                          checked
                            ? "border-amber-400 bg-amber-500 text-white"
                            : "border-slate-300 bg-white text-transparent hover:border-amber-400"
                        }`}
                      >
                        ✓
                      </button>
                      <PriorityBadge p={t.priority} />
                      <span
                        className={`min-w-0 flex-1 break-keep text-sm leading-snug ${
                          checked ? "text-slate-400 line-through" : "text-slate-800"
                        }`}
                      >
                        {t.title}
                      </span>
                      {/* 버튼 묶음 — 모바일에서는 제 줄을 차지해 손가락으로 누르기 쉽게 */}
                      <span className="flex w-full items-center gap-1.5 sm:w-auto sm:shrink-0">
                        {sub && (
                          <span
                            className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700"
                            title="교재 서브노트 원본이 있어요"
                          >
                            📖 교재
                          </span>
                        )}
                        {rounds > 0 && (
                          <span
                            className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700"
                            title="체크한 만큼 회독 관리에 쌓입니다"
                          >
                            🔁 {rounds}회독
                          </span>
                        )}
                        {/* 두음신공은 topicId 가 없어도 교재 서브노트만 있으면 열린다
                            (제목으로 찾는다). topicId 유무로 버튼을 감추면
                            프로세스 상태 전이도·CPU 스케줄링처럼 topics.json 에
                            없는 교재 전용 토픽이 학습을 못 하게 된다. */}
                        <Link
                          href={`${explainHref(t.title)}${t.topicId ? `&topicId=${t.topicId}` : ""}`}
                          className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-center text-xs font-medium text-slate-600 hover:bg-slate-100 sm:flex-initial sm:py-1"
                        >
                          💡 설명
                        </Link>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : today.day.kind === "review" ? (
            <div className="rounded-xl bg-gradient-to-br from-amber-50 to-slate-50 p-5">
              <p className="text-2xl">🔁</p>
              <p className="mt-1 text-sm font-bold text-amber-700">회독하는 날</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {today.day.note}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href="/commute"
                  className="rounded-lg bg-slate-700 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  🚇 지하철 모드로 퀴즈 풀기
                </Link>
                <Link
                  href="/review"
                  prefetch={false}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  🔁 회독 관리
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-gradient-to-br from-indigo-50 to-slate-50 p-5 text-center">
              <p className="text-2xl">{today.day.kind === "class" ? "🏫" : "🌙"}</p>
              <p className="mt-1 text-sm font-bold text-indigo-700">
                {today.day.label}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {today.day.note}
              </p>
            </div>
          )}
        </div>
      )}

      <h2 className="mb-1 mt-10 text-lg font-bold text-slate-900">메뉴</h2>
      <p className="mb-4 text-sm text-slate-500">
        이해 → 암기 → 답안 → 복습 순서로 학습하면 효과적입니다.
      </p>
      <div className="space-y-6">
        {menuGroups.map((g) => (
          <section key={g.group}>
            <h3 className="mb-2 text-sm font-semibold text-slate-600">
              {g.group}
            </h3>
            {/* grid-cols-1 = minmax(0,1fr) — 안 주면 긴 설명(truncate)이 칸을 밀어 폰에서 가로로 넘친다 */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {g.items.map((m) => (
                <Link
                  key={m.href}
                  href={m.href}
                  prefetch={prefetchFor(m.href)}
                  className="group flex min-w-0 items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-300 hover:shadow-md"
                >
                  <div
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-gradient-to-br ${m.color} text-xl`}
                  >
                    {m.emoji}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-slate-900 group-hover:text-brand-600">
                      {m.title}
                    </h4>
                    <p className="truncate text-xs text-slate-500">{m.desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}


/** 히어로의 날짜 줄 — 2027년 전에는 남은 날, 2027년에는 며칠째·남은 날(보는 사람 기기 날짜라 화면에 붙은 뒤에 센다) */
function YearCount() {
  const [txt, setTxt] = useState<string | null>(null);
  useEffect(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const start = new Date(2027, 0, 1).getTime();
    const end = new Date(2028, 0, 1).getTime();
    const day = 86400000;
    if (today < start) setTxt(`2027년까지 D-${Math.round((start - today) / day)} · 준비 운동은 끝났다`);
    else if (today < end) setTxt(`2027년 ${Math.round((today - start) / day) + 1}일째 · 남은 날 ${Math.round((end - today) / day) - 1}일`);
    else setTxt(null);
  }, []);
  if (!txt) return null;
  return (
    <span className="rounded-full border border-amber-300/50 bg-black/40 px-3 py-1 text-[11px] font-bold text-amber-200">
      ⏳ {txt}
    </span>
  );
}

/** 오늘의 독설 — 날마다 한 줄씩 돌아간다(사용자가 자극적인 말을 원했다). 날짜로 고르므로 화면에 붙은 뒤에 정한다 */
const SHOUTS = [
  "이거 아니면 너는 안 된다. 목숨 걸어라.",
  "2027년에 못 붙으면, 넌 평생 ‘준비 중’이다.",
  "오늘 안 쓴 답안은 시험장에서도 절대 안 써진다.",
  "핑계는 불합격자의 언어다. 입 닫고 써라.",
  "아는 것 같다는 건 모른다는 뜻이다. 백지에 써 봐라.",
  "남들은 지금 이 순간에도 한 토픽 더 쓴다.",
  "떨어지고 나서 울지 마라. 울 시간에 지금 써라.",
] as const;
function Shout() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const now = new Date();
    setI(Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86400000) % SHOUTS.length);
  }, []);
  return (
    <p className="ny-shout mt-3 max-w-2xl text-base font-extrabold leading-snug sm:text-2xl">
      {SHOUTS[i]}
    </p>
  );
}
