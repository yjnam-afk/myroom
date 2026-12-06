import MapClient, { type TopicStat } from "./MapClient";
import { SUBNOTES } from "@/data/textbookSubnotes";
import { COURSE_TOPICS } from "@/data/curriculum";
import { examHistory, pastExams, mockExams } from "@/lib/examHistory";
import { peerAnswersFor } from "@/data/peerAnswers";
import { isCommentary } from "@/lib/answerKind";
import { LEVEL_MAPS, chipKey, chipTopic } from "@/data/levelMaps";
import { SUB_TOPICS } from "@/data/subTopics";
import { myNotesFor } from "@/data/myNotes";
import examTopics from "@/data/examTopics.json";
import { examNoteFor } from "@/data/examNotes";
import { legacyDefFor } from "@/lib/explainData";
import type { ExamMemo } from "./MemoBox";

/**
 * 토픽 지도 — 서버 컴포넌트.
 *
 * 지도의 칩 색(출제 빈도)·답안 표시에 쓰는 토픽별 숫자를 여기서 한 번 세어 넘긴다.
 * 문항·답안 자료는 커서 브라우저로 보내지 않는다(토픽 설명 화면과 같은 방식).
 */
export default function MapPage() {
  const titles = new Set<string>();
  for (const s of SUBNOTES) titles.add(s.title);
  for (const list of Object.values(COURSE_TOPICS)) for (const t of list) titles.add(t.title);
  // 교재 속 서브 토픽 — 상위 칩 아래 작은 칩의 출제 수
  for (const st of SUB_TOPICS) titles.add(st.name);
  // 교재 밖 토픽(기출·모의고사에만 나오는 주제) — 지도에 작은 칩으로 함께 보인다
  for (const e of examTopics as { name: string }[]) titles.add(e.name);
  const stats: Record<string, TopicStat> = {};
  for (const t of Array.from(titles)) {
    const peers = peerAnswersFor(t);
    const commentary = peers.filter(isCommentary).length;
    stats[t] = {
      past: pastExams(t).length,
      ns: examHistory(t).length,
      mock: mockExams(t).length,
      ans: peers.length - commentary,
      com: commentary,
      mine: myNotesFor(t).length,
    };
  }
  // 레벨 맵 칩 출제 횟수 — 토픽에 걸린 칩은 그 토픽 숫자, 아니면 칩 글자로 문항을 찾는다
  const chipHits: Record<string, number> = {};
  for (const maps of Object.values(LEVEL_MAPS))
    for (const m of maps)
      for (const c of [...m.rows.flatMap((r) => r.cells.flat()), ...(m.all?.chips ?? [])]) {
        const k = chipKey(c);
        const t = chipTopic(c);
        const key = `${k}|${t ?? ""}`;
        if (key in chipHits) continue;
        const s = t ? stats[t] : undefined;
        chipHits[key] = s ? s.past + s.ns + s.mock : pastExams(k).length + examHistory(k).length + mockExams(k).length;
      }
  // 교재 밖 토픽의 키워드 — 해설집·모범답안에서 옮긴 정리(examNotes)의 키워드·표 이름 칸. 지도에서 칩 아래에 보인다
  const examKeys: Record<string, string[]> = {};
  // 교재 밖 토픽의 정의·특징 — 지도에서 토픽을 고르면 「외울 것」 칸에 보인다. 옮긴 정리가 없으면 기필반 카드 정의
  const examMemo: Record<string, ExamMemo> = {};
  for (const e of examTopics as { name: string }[]) {
    const n = examNoteFor(e.name);
    if (n?.definition && !n.offTopic) examMemo[e.name] = { d: n.defShort || n.definition, l: n.lead, f: n.features?.slice(0, 4), from: n.source.claude ? "Claude 일반 정의" : n.source.hand ? "모범답안" : "해설집" };
    else {
      const d = legacyDefFor(e.name);
      if (d) examMemo[e.name] = { d, from: "기필반 자료" };
    }
    if (!n) continue;
    const seen = new Set<string>();
    const out: string[] = [];
    const add = (raw: string) => {
      const k = (raw || "").replace(/\s*\n\s*/g, " ").trim();
      if (k.length < 2 || k.length > 26 || seen.has(k)) return;
      seen.add(k);
      out.push(k);
    };
    for (const k of n.keywords ?? []) add(k);
    // 키워드 칸이 없는 정리(손글씨 답안 등)는 표의 이름 칸에서
    if (out.length < 4) for (const t of n.tables ?? []) for (const r of t.rows) if (t.headers.length >= 2) add(r[t.headers.length === 3 ? 1 : 0]);
    if (out.length) examKeys[e.name] = out.slice(0, 8);
  }
  return <MapClient stats={stats} chipHits={chipHits} examKeys={examKeys} examMemo={examMemo} />;
}
