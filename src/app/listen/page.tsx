import { PageHeader } from "@/components/ui";
import { DOMAINS } from "@/lib/domains";
import { quizTopics } from "@/lib/quizData";
import ListenClient from "./ListenClient";

export const metadata = { title: "듣기" };

/**
 * 🎧 듣기 — 고른 과목·중요도의 토픽을 「핵심 문장」만 소리로 듣는다.
 * 2026-11-30 "이걸 어떻게 들으라는거지..?" · "내가 지하철 메뉴에 있는걸 다 읽으라는 것도 아니잖아" —
 * 듣기를 지하철 읽기 화면 구석의 단추로 붙여 두어, 과목 글 전체를 처음부터 읽는 것처럼 돼 있었다.
 * 여기서는 무엇을 들을지(과목 · 중요도)를 고르고 ▶ 하나만 누른다. 읽는 문장과 돌아오는 간격은 lib/listenCore 의 카드·LAGS 그대로다.
 */
export default function ListenPage() {
  const subjects = DOMAINS.map((d) => {
    const n = { 상: 0, 중: 0, 하: 0 };
    for (const t of quizTopics(d.code)) n[t.priority === "상" ? "상" : t.priority === "중" ? "중" : "하"]++;
    return { code: d.code, label: d.label, n };
  }).filter((s) => s.n.상 + s.n.중 + s.n.하 > 0);
  return (
    <div className="mx-auto max-w-2xl pb-10">
      <PageHeader title="🎧 듣기" desc="들을 과목과 범위를 고르고 ▶ 를 누르세요. 토픽마다 정의 한 문장과 대표 항목만 읽고, 앞에서 들은 토픽이 간격을 두고 다시 돌아옵니다. 묻지 않습니다 — 틀어 두기만 하면 됩니다." />
      <ListenClient subjects={subjects} />
    </div>
  );
}
