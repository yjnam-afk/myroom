/**
 * 교재 밖 토픽 정리 — 해설집 스캔에서 옮긴 내용(2026-11-23 "다음에 할 일이 끊겨있네" — 해설집이 걸린 주제부터 내용 정리).
 *
 * 교재에 쪽이 없는 토픽(examTopics.json)은 화면에 출제 문항·답안만 모였다. 그 토픽을 다룬 해설집(문항에 직접 걸린 것)의
 * 정의·표를 **해설에 적힌 대로** 옮겨 둔다 — 지어 넣지 않는다. 메모리 월·PIM 처럼 서브노트로 만들지는 않았다(지도 계층·답안 틀·
 * 「왜 있나」까지 다 채워야 해서). 토픽 설명 화면이 「📘 해설집에서 옮긴 정리」 칸으로 보여 주고, 출처 해설을 적는다.
 * 자료는 examNotes.json(키 = examTopics 의 name). 옮김은 스캔을 읽은 것이라 오탈자가 있을 수 있다 — 아래 해설집 원본이 기준이다.
 */
import notes from "./examNotes.json";
import genNotes from "./genNotes.json";

export type ExamNote = {
  lead?: string;
  definition?: string;
  /** 답안지용 정의 한 줄(27~30칸) — 정의 원문에서 조사·수식어만 덜어 냈다(2026-12-05 "정의가 왜 이래???") */
  defShort?: string;
  /** 특징 3개 — 해설에 「특징」이 없으면 그 정리의 정의·키워드·표에서 성질을 뽑아 적었다(2026-12-05 "특징은 왜 안쓰고??") */
  features?: string[];
  /** 정의가 딴 개념의 것(SSD 정리에 FTL 정의) — 답안지 정의 칸에 쓰지 않는다 */
  offTopic?: string;
  keywords?: string[];
  tables?: { caption: string; headers: string[]; rows: string[][] }[];
  figures?: string[];
  pros?: Record<string, string[]>;
  uses?: string[];
  /** 옮겨 온 해설 — 답안 id · 출처 · 그 해설의 문제. hand = 해설집이 아니라 채점받은 손글씨 모범답안에서 옮긴 것 */
  source: { answerId: string; exam: string; question: string; hand?: boolean; claude?: boolean };
  /** 해설 정리에 정의·특징이 없어 Claude 가 일반 정의로 채운 칸 이름(genNotes.json) — 화면에 「Claude 작성」으로 표시 */
  genFields?: string[];
};

/**
 * Claude 가 쓴 일반 정의(genNotes.json, 2026-12-06 "여전히 교재에 없다고 페이지를 구성하지 않은 토픽이 있네 / 정의도 없고").
 * 교재·기필반·해설집·모범답안 어디에도 정의가 없던 지도 토픽 — 해설·답안이 없어 옮길 원문이 없다. 화면은 「🤖 Claude 가 쓴 일반 정의 — 교재·해설 원문 아님」으로 보인다.
 * 해설 정리(examNotes)가 있는데 정의·특징만 없던 토픽은 그 칸만 채운다(genFields).
 */
type GenNote = Pick<ExamNote, "lead" | "definition" | "defShort" | "features" | "keywords" | "tables">;
const NOTES = notes as Record<string, ExamNote>;
const GEN = genNotes as Record<string, GenNote>;
const CLAUDE_SOURCE = { answerId: "", exam: "Claude 작성 — 교재·해설집·모범답안에 정의가 없는 토픽이라 일반적으로 쓰이는 정의를 정리했다", question: "", claude: true };

export const examNoteFor = (title?: string | null): ExamNote | undefined => {
  if (!title) return undefined;
  const k = title.trim();
  const n = NOTES[k];
  const g = GEN[k];
  if (!g) return n;
  if (!n) return { ...g, source: CLAUDE_SOURCE };
  // 해설 정리에 없는 칸만 채운다 — 해설에서 옮긴 칸은 그대로
  const fill: (keyof GenNote)[] = ["lead", "definition", "defShort", "features"];
  const has = (v: unknown) => !!(v as string | string[] | undefined)?.length;
  // 정의가 딴 개념 것(offTopic)이면 정의 두 칸은 바꿔 넣고, 나머지는 비어 있을 때만
  const add = fill.filter((f) => has(g[f]) && (!has(n[f]) || (n.offTopic && (f === "definition" || f === "defShort"))));
  if (!add.length) return n;
  const out: ExamNote = { ...n, offTopic: undefined, genFields: add };
  for (const f of add) (out as Record<string, unknown>)[f] = g[f];
  return out;
};
