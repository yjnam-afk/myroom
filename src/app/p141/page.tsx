import Link from "next/link";
import { PageHeader } from "@/components/ui";
import questions from "@/data/questions.json";
import meta from "@/data/p141.json";
import { answersForQuestion, isSameQuestion, topicChips } from "@/lib/questionAnswers";
import { matchSubnoteTitle } from "@/lib/matchSubnote";
import { isCommentary } from "@/lib/answerKind";
import { explainHref } from "@/lib/links";
import { PeriodTabs } from "./PeriodTabs";

/**
 * 🎯 141회 대비 예상 100제 — 사용자가 올린 「141회 대비 토픽 문제 목록」 엑셀(1교시 50 · 2교시 50)을 따로 보는 화면.
 * 2026-12-26 "엑셀파일 문제은행으로 간겨? 따로 볼수가 없네" — 문제은행·기출문제의 모의고사 회차로만 넣어 두었더니 찾을 수가 없었다.
 * 문항은 questions.json 의 `p141-001`~`100`, 엑셀의 도메인·토픽 칸은 p141.json. 풀이(해설·모범답안)는 기출문제 화면에서 그 문제 하나만 열어 본다.
 * 1교시 · 2교시는 탭으로 따로 본다(PeriodTabs — 2026-12-28).
 */
type Q = { id: string; period: string; category: string; text: string; round?: string };
const ROUND = "141회 대비 예상 100제 (2026.12)";
const META = meta as Record<string, { domain: string; topic: string }>;
const LIST = (questions as Q[]).filter((q) => q.id.startsWith("p141-"));
const bare = (t: string) => t.replace(/\s*[(（][^)）]*[)）]\s*$/, "");

export default function P141Page() {
  const rows = LIST.map((q) => {
    const answers = answersForQuestion(q.text, q.id, q.period);
    const same = answers.filter((a) => isSameQuestion(a, q.text, q.id));
    return {
      q,
      m: META[q.id],
      chips: topicChips(q.text),
      template: matchSubnoteTitle(q.text),
      total: answers.length,
      sameHaesul: same.filter((a) => isCommentary(a)).length,
      sameHand: same.filter((a) => !isCommentary(a)).length,
    };
  });
  const withSame = rows.filter((r) => r.sameHaesul + r.sameHand > 0).length;
  const roundHref = `/exam?kind=${encodeURIComponent("모의고사")}&round=${encodeURIComponent(ROUND)}`;
  const examHref = (id: string) => `${roundHref}&id=${id}`;
  return (
    <div>
      <PageHeader
        title="🎯 141회 대비 예상 100제"
        desc="ITPE 「141회 대비 토픽 문제 목록」 — 1교시 50 · 2교시 50. 이 100개는 전부 써 보고 들어간다"
        up={[{ href: "/exam", label: "📝 기출문제" }]}
      />
      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] leading-relaxed text-slate-700">
        <p>
          100문제 가운데 <b>{withSame}문제</b>는 이 문제 그대로의 해설·모범답안이 있다(🎯). 나머지는 같은 토픽의 답안이 붙는다. 「풀이 보기」를 누르면
          그 문제의 해설집·모범답안·답안지 템플릿이 열린다. 아래에서 교시를 골라 따로 본다.
        </p>
      </div>
      <PeriodTabs
        tabs={["1교시", "2교시"].map((per) => {
        const part = rows.filter((r) => r.q.period === per);
        return {
          key: per,
          label: per,
          count: part.length,
          same: part.filter((r) => r.sameHaesul + r.sameHand > 0).length,
          note: per === "1교시" ? "10점 · 1쪽 · 10분" : "25점 · 3쪽 · 25분",
          body: (
          <section className="mb-8">
            <p className="mb-2 text-[12px]">
              <Link href={`${roundHref}&period=${encodeURIComponent(per)}`} className="font-semibold text-brand-700 hover:underline">
                기출문제 화면에서 {per} {part.length}문제를 답안과 함께 이어 보기 →
              </Link>
            </p>
            <ol className="space-y-2">
              {part.map(({ q, m, chips, template, total, sameHaesul, sameHand }) => (
                <li key={q.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">{parseInt(q.id.slice(5))}</span>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600">{m?.domain ?? q.category}</span>
                    <span className="text-[13px] font-bold text-slate-900">{m?.topic}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-slate-800">{q.text}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <Link href={examHref(q.id)} className="rounded-full bg-brand-700 px-2.5 py-1 font-semibold text-white hover:bg-brand-600">
                      풀이 보기 →
                    </Link>
                    {sameHaesul + sameHand > 0 ? (
                      <span className="font-semibold text-emerald-700">
                        🎯 이 문제의 {sameHaesul > 0 ? `해설 ${sameHaesul}` : ""}
                        {sameHaesul > 0 && sameHand > 0 ? " · " : ""}
                        {sameHand > 0 ? `모범답안 ${sameHand}` : ""}
                      </span>
                    ) : (
                      <span className="text-slate-400">{total > 0 ? `같은 토픽 답안 ${total}편` : "붙는 답안 없음"}</span>
                    )}
                    {template && (
                      <Link href={explainHref(template)} className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-700">
                        📝 템플릿 · {bare(template)}
                      </Link>
                    )}
                    {chips
                      .filter((c) => c !== template)
                      .slice(0, 3)
                      .map((c) => (
                        <Link key={c} href={explainHref(c)} className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-slate-600 hover:border-brand-300">
                          {bare(c)}
                        </Link>
                      ))}
                  </div>
                </li>
              ))}
            </ol>
          </section>
          ),
        };
        })}
      />
    </div>
  );
}
