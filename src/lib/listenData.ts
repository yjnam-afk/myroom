import { quizTopics, type QuizTopic } from "@/lib/quizData";
import { subnoteByTitle } from "@/data/textbookSubnotes";
import { FRAME_BY_CODE, frameOf } from "@/data/answerFrames";
import type { DrillTopic } from "@/lib/listenCore";

/**
 * 듣기가 읽을 것 — 토픽 한 개의 재료. 정의·특징·표는 퀴즈와 같은 재료(교재 서브노트), 리드문은 서브노트 `lead`,
 * 개념도 틀·3단락은 사용자의 돌려막기 시트(topicFrames)다. 지어 넣지 않는다.
 * full = 표 항목 설명·키워드까지(「전부」 분량에서만 읽는다 — 「🎧 듣기」 화면은 빼고 받는다).
 */
export function drillTopicOf(q: QuizTopic, full: boolean): DrillTopic {
  const f = frameOf(q.title);
  return {
    n: q.name,
    d: q.short,
    f: q.features,
    k: full ? q.keywords.slice(0, 8) : [],
    c: q.concepts.slice(0, 4).map((c) => [c.name, c.def] as [string, string]),
    h: subnoteByTitle(q.title)?.lead || undefined,
    e: f ? ([FRAME_BY_CODE[f.group]?.name ?? "", f.type, f.target] as [string, string, string]) : undefined,
    l: q.tables.slice(0, 3).map((tb, ti) => {
      // 표 이름에 붙은 두음(「발생 조건 [상점비환]」)은 따로 읽는다
      const mn = tb.caption.match(/[[(（]([가-힣 ]{3,12})[\])）]/)?.[1];
      const cap = tb.caption.replace(/\s*[[(（][^\])）]*[\])）]/g, "").replace(/\s*[—–-]\s.*$/, "").trim() || tb.caption;
      // 설명 칸은 앞의 표 두 장만(1교시 답안의 표가 두 장이다). 설명이 없는 표는 이름만
      const descs = full && ti < 2 && tb.hinted ? tb.items.map((it) => it.desc) : undefined;
      return [cap, tb.items.map((it) => it.name), mn ?? null, descs] as [string, string[], string | null, string[] | undefined];
    }),
  };
}

/** 「🎧 듣기」 화면의 토픽 — id(기억용) · 중요도 · 분류 이름이 붙는다. 차례는 토픽 지도 차례 */
export type ListenTopic = DrillTopic & { id: string; p: string; g: string };
export function listenTopics(code: string): ListenTopic[] {
  return quizTopics(code).map((q) => ({ ...drillTopicOf(q, false), id: `${code}:${q.id}`, p: q.priority ?? "", g: q.group }));
}
