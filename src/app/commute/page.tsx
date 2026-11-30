import { PageHeader } from "@/components/ui";
import { DOMAINS } from "@/lib/domains";
import { quizTopics } from "@/lib/quizData";
import { ResumeLink } from "./ReadTracker";
import SubjectCards from "./SubjectCards";

/**
 * 지하철 — 퀴즈로 조금씩 외우기. 과목을 고르면 그 과목 토픽이 토픽 지도 차례로 문제로 나온다.
 * 2026-11-29 "지하철은 퀴즈형태로 점진적 암기를 하고싶어" · "기초가 없다 생각하고 시작" — 새 토픽은 네 걸음으로 배우고(짧게 읽고 방금 읽은 것만 한 문제),
 * 배운 토픽은 날을 띄워 조금씩 어렵게 다시 묻는다(QuizClient.tsx 머리말).
 * 2026-11-15 에 만든 「술술 읽기」는 과목마다 「📖 읽기만 하기」로 남아 있다(/commute/{과목코드}).
 */
export default function CommutePage() {
  const subjects = DOMAINS.map((d) => ({ code: d.code, label: d.label, ids: quizTopics(d.code).map((t) => t.id) })).filter((s) => s.ids.length > 0);
  return (
    <div>
      <PageHeader title="🚇 지하철 — 퀴즈로 외우기" desc="아무것도 몰라도 됩니다. 토픽마다 짧게 읽고, 방금 읽은 것만 한 문제씩 풉니다. 배운 토픽은 다음 날부터 조금씩 어렵게 다시 물어봅니다. 손이 없을 때는 「📖 읽기 · 🔁 흘려듣기」를 틀어 두면 토픽마다 같은 짧은 문장(정의·특징·표 항목·결론)이 간격을 두고 계속 돌아옵니다." />
      <SubjectCards subjects={subjects} />
      <div className="mt-6">
        <ResumeLink />
      </div>
    </div>
  );
}
