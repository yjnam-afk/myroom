import { notFound } from "next/navigation";
import { DOMAINS } from "@/lib/domains";
import { quizTopics } from "@/lib/quizData";
import QuizClient from "../../QuizClient";

/** 과목마다 퀴즈 한 쪽 — 빌드할 때 13쪽을 미리 만들어 둔다(문제 재료가 쪽 안에 있어 지하철에서 통신이 끊겨도 풀 수 있다) */
export function generateStaticParams() {
  return DOMAINS.map((d) => ({ d: d.code }));
}
export const dynamicParams = false;

export default function CommuteQuiz({ params }: { params: { d: string } }) {
  const dom = DOMAINS.find((x) => x.code === params.d);
  if (!dom) notFound();
  return <QuizClient d={dom.code} label={dom.label} topics={quizTopics(dom.code)} />;
}
