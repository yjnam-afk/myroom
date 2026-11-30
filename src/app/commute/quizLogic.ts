/**
 * 지하철 퀴즈의 문제 만들기·채점 — 화면(QuizClient)에서 떼어 낸 순수 계산이다(상태·그리기 없음).
 * 재료(QuizTopic)는 교재 서브노트 글자 그대로이고 여기서는 빈칸을 뚫고, 적을 칸을 묶고, 적은 말을 답과 견준다.
 */
import type { QuizTopic } from "@/lib/quizData";
import { escapeRegExp } from "@/lib/titleNorm";
import { MAX_LV, type Rec } from "./quizStore";

export type LearnKind = "term" | "order" | "def" | "item";
export const LEARN_LABEL: Record<LearnKind, string> = { term: "왜 있나", order: "어떻게 돌아가나", def: "교재 정의", item: "구성" };
export type Item = { id: string; mode: "learn"; step: LearnKind } | { id: string; mode: "review" };
/** 적을 칸 하나 — hint 는 그 칸의 도움말(표 설명 등), answer 는 교재 글자 */
export type Blank = { hint?: string; answer: string };
/** 적을 칸 묶음. text = 빈칸(①②…)이 든 문장, any = 차례 없이 적어도 되는 묶음(특징·키워드·표 항목 이름) */
export type Section = { title: string; text?: string; any?: boolean; blanks: Blank[] };
export type Question =
  | {
      form: "choice";
      prompt: string;
      /** 문제 본문(정의·설명) — **굵게** 가능 */
      body?: string;
      options: string[];
      answer: number;
      /** 답을 고른 뒤 보여 줄 한 줄 */
      note?: string;
      label: string;
    }
  | { form: "write"; prompt: string; label: string; sections: Section[] };
/** 키워드 가운데 이만큼 맞혀야 통과 */
export const PASS = 0.8;

export const PRI_KEY = "commute-quiz-pri";
export type Pri = "all" | "mid" | "top";
export const PRI_LABEL: Record<Pri, string> = { all: "전체", mid: "상·중", top: "상만" };
export const priOk = (t: QuizTopic, p: Pri) => p === "all" || t.priority === "상" || (p === "mid" && t.priority === "중");

export const shuffle = <T,>(a: T[]): T[] => {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};
export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
export const bare = (s: string) => s.replace(/\s*[(（].*$/, "").trim();

export const hide = (text: string, word: string) => (bare(word).length >= 2 ? text.replace(new RegExp(escapeRegExp(bare(word)), "g"), "○○") : text);

/** 이 토픽의 배우기 걸음 — 재료가 없는 걸음은 뺀다 */
export function learnSteps(t: QuizTopic): LearnKind[] {
  const s: LearnKind[] = [];
  if (t.why || t.terms.length) s.push("term");
  if (t.how.length) s.push("order");
  s.push("def");
  if (t.tables.length) s.push("item");
  return s;
}

export const CIRC = "①②③④⑤⑥⑦⑧⑨⑩";
export const plain = (s: string) => s.replace(/\*\*/g, "");

/**
 * 정의에서 적을 칸 — 교재가 색으로 강조한 낱말(**굵게**)을 비운다. 강조 표시가 없는 정의는 교재 키워드 가운데
 * 정의에 그대로 나오는 말을 비우고, 그것도 없으면 정의 한 문장을 통째로 떠올리게 한다(스스로 채점).
 */
export function defSection(t: QuizTopic): Section {
  const parts = t.def.split("**");
  const blanks: Blank[] = [];
  let text = "";
  if (parts.length >= 3) {
    parts.forEach((p, i) => {
      if (i % 2 && p.trim().length >= 2 && blanks.length < 6) {
        blanks.push({ answer: p.trim() });
        text += ` ${CIRC[blanks.length - 1]}＿＿＿ `;
      } else text += p;
    });
  } else {
    const def = plain(t.def);
    const hits = Array.from(new Set(t.keywords.map(bare)))
      .filter((k) => k.length >= 2 && k.length <= 14)
      .map((k) => ({ k, at: def.indexOf(k) }))
      .filter((x) => x.at >= 0)
      .sort((x, y) => x.at - y.at);
    let from = 0;
    for (const h of hits) {
      if (h.at < from || blanks.length >= 4) continue;
      blanks.push({ answer: h.k });
      text += def.slice(from, h.at) + ` ${CIRC[blanks.length - 1]}＿＿＿ `;
      from = h.at + h.k.length;
    }
    text += def.slice(from);
  }
  // 강조 표시가 없는 정의에서 키워드가 하나만 걸리면 빈칸 하나짜리 문제가 된다 — 그럴 바엔 문장을 통째로 떠올린다
  if (!blanks.length || (parts.length < 3 && blanks.length < 2)) return wholeDef(t);
  return { title: "정의 — 빈칸에 들어갈 핵심어", text: text.replace(/\s+/g, " ").trim(), blanks };
}
export const wholeDef = (t: QuizTopic): Section => ({ title: "정의 한 문장", blanks: [{ answer: plain(t.def) }] });
export const conceptSection = (t: QuizTopic): Section => ({ title: "개념별 정의", blanks: t.concepts.slice(0, 4).map((c) => ({ hint: c.name, answer: c.def })) });
export const featSection = (t: QuizTopic): Section => ({ title: `특징 ${t.features.length}개`, any: true, blanks: t.features.map((f) => ({ answer: f })) });
export const keySection = (t: QuizTopic): Section => ({ title: `교재 키워드 ${t.keywords.length}개`, any: true, blanks: t.keywords.map((k) => ({ answer: k })) });
/** 표 한 장의 항목 이름 — hints 면 설명을 보여 주고 그 자리에 이름을 적는다. 아니면 표 이름만 보고 전부 적는다 */
export const tableSection = (tb: QuizTopic["tables"][number], wantHints: boolean): Section => {
  const hints = wantHints && tb.hinted;
  return {
    title: hints ? `${tb.caption} — 설명을 보고 이름 적기` : `${tb.caption} — 항목 ${tb.items.length}개`,
    any: !hints,
    blanks: tb.items.map((it) => ({ hint: hints ? `${it.group ? `[${it.group}] ` : ""}${hide(it.desc, it.name)}` : undefined, answer: it.name })),
  };
};
/**
 * 「어떻게 돌아가나」 걸음의 문제 — 방금 읽은 문장에서 이 토픽의 이름(표 항목·먼저 알아둘 말·키워드) 하나를 가리고 고르게 한다.
 * 예전엔 「둘 중 먼저 일어나는 일은?」이었는데, 절차가 아닌 설명(방법론의 유형 …)에서는 물음 자체가 말이 안 됐다.
 */
export function blankQuestion(t: QuizTopic): Question | null {
  const words = Array.from(
    new Set([...t.tables.flatMap((tb) => tb.items.map((it) => bare(it.name))), ...t.terms.map((x) => bare(x[0])), ...t.keywords.map(bare)].filter((w) => w.length >= 2 && w.length <= 20 && w !== t.name)),
  );
  const hits = t.how.flatMap((h) => words.filter((w) => h.includes(w)).map((w) => ({ h, w })));
  if (!hits.length) return null;
  const { h, w } = pick(hits);
  const others = shuffle(words.filter((x) => x !== w && !h.includes(x) && !x.includes(w) && !w.includes(x))).slice(0, 3);
  if (!others.length) return null;
  const opts = shuffle([w, ...others]);
  return { form: "choice", label: "빈칸", prompt: "방금 읽은 글에서, 빈칸에 들어갈 말은?", body: h.replace(new RegExp(escapeRegExp(w), "g"), "＿＿＿"), options: opts, answer: opts.indexOf(w), note: h };
}
export const write = (t: QuizTopic, label: string, sections: Section[]): Question => ({
  form: "write",
  label,
  prompt: `「${t.name}」 — 답안지에 쓸 키워드를 적어 보세요.`,
  sections: sections.filter((s) => s.blanks.length > 0),
});

/** 배우기 넷째 걸음에 보여 주고 묻는 표 — 이름마다 설명이 붙은 첫 표 */
export const learnTable = (t: QuizTopic) => t.tables.find((x) => x.hinted) ?? t.tables[0];

/** 배우기 걸음의 문제 — 방금 본 카드 안에서만 낸다. 낼 것이 없으면 null(읽기만 하고 넘어간다) */
export function learnQuestion(t: QuizTopic, step: LearnKind): Question | null {
  if (step === "term") {
    if (t.terms.length < 2) return null;
    const [w, m] = pick(t.terms);
    const opts = shuffle(t.terms.map((x) => x[0]));
    return { form: "choice", label: "말 고르기", prompt: "방금 읽은 말 가운데, 이 뜻에 맞는 것은?", body: hide(m, w), options: opts, answer: opts.indexOf(w), note: `${w} · ${m}` };
  }
  if (step === "order") return blankQuestion(t);
  if (step === "def") return write(t, "정의 핵심어 적기", [defSection(t), featSection(t)]);
  return write(t, "표 항목 적기", [tableSection(learnTable(t), true)]);
}

/** 다시 물을 때의 문제 — 전부 적기. 단계가 오를수록 도움말이 줄고 적을 것이 는다 */
export function reviewQuestion(t: QuizTopic, lv: number): Question {
  const stage = lv >= MAX_LV ? pick([3, 4, 4]) : Math.max(1, lv);
  if (stage === 1) return write(t, "정의 핵심어 · 특징", [defSection(t), featSection(t)]);
  if (stage === 2) return t.tables.length ? write(t, "표 항목 적기", [tableSection(pick(t.tables), true)]) : write(t, "교재 키워드", [keySection(t), featSection(t)]);
  if (stage === 3) return write(t, "교재 키워드 · 표 항목", [keySection(t), ...(t.tables.length ? [tableSection(pick(t.tables), false)] : [featSection(t)])]);
  return write(t, "백지로 쓰기", [wholeDef(t), conceptSection(t), featSection(t), keySection(t), ...t.tables.slice(0, 2).map((tb) => tableSection(tb, false))]);
}

// ── 적은 것과 답 견주기 ──
export const nz = (s: string) => s.toLowerCase().replace(/[\s·ㆍ,./()（）[\]\-–~'"‘’“”:;→]/g, "");
/** 답의 여러 꼴 — 괄호를 뗀 것, 괄호 속(두음·영문), 짧은 답은 「/」「,」로 나눈 조각 */
export function variants(a: string): string[] {
  const noParen = a.replace(/[(（][^)）]*[)）]/g, "");
  const out = [a, noParen];
  const m = a.match(/[(（]([^)）]+)[)）]/);
  if (m) out.push(m[1]);
  if (a.length <= 24) out.push(...noParen.split(/[/,]/));
  return Array.from(new Set(out.map(nz).filter((x) => x.length >= 1)));
}
/** 적은 말이 답과 같은가 — 띄어쓰기·기호는 안 보고, 답의 대부분(6할)을 적었으면 같다고 본다 */
export function same(typed: string, answer: string): boolean {
  const x = nz(typed);
  if (!x) return false;
  return variants(answer).some((v) => v === x || (x.length >= 2 && v.length >= 2 && ((v.includes(x) && x.length >= v.length * 0.6) || (x.includes(v) && v.length >= x.length * 0.6))));
}
/** 칸마다 맞았나 — 차례 없는 묶음은 적은 말을 아직 안 맞힌 답 어디에든 맞춰 본다 */
export function grade(sections: Section[], typed: string[]): boolean[] {
  const marks: boolean[] = [];
  let at = 0;
  for (const sec of sections) {
    const mine = typed.slice(at, at + sec.blanks.length);
    const got = sec.blanks.map(() => false);
    if (sec.any) {
      for (const w of mine) {
        const i = sec.blanks.findIndex((b, k) => !got[k] && same(w ?? "", b.answer));
        if (i >= 0) got[i] = true;
      }
    } else sec.blanks.forEach((b, i) => (got[i] = same(mine[i] ?? "", b.answer)));
    marks.push(...got);
    at += sec.blanks.length;
  }
  return marks;
}

/** 이번 묶음 — 다시 물을 날이 된 토픽 몇 개(몸풀기) + 새 토픽 한두 개의 배우기 걸음 */
export function buildBatch(topics: QuizTopic[], recs: Record<string, Rec>, pri: Pri, day: number, ahead = false): Item[] {
  const due = topics
    .filter((t) => recs[t.id] && recs[t.id].lv >= 1 && recs[t.id].due <= day)
    .sort((a, b) => recs[a.id].due - recs[b.id].due || recs[a.id].lv - recs[b.id].lv)
    .slice(0, 5);
  const half = topics.filter((t) => recs[t.id] && recs[t.id].lv === 0);
  const fresh = topics.filter((t) => !recs[t.id] && priOk(t, pri));
  const learn = [...half, ...fresh].slice(0, due.length >= 3 ? 1 : 2);
  const out: Item[] = [
    ...due.map((t) => ({ id: t.id, mode: "review" as const })),
    ...learn.flatMap((t) => learnSteps(t).slice(recs[t.id]?.st ?? 0).map((step) => ({ id: t.id, mode: "learn" as const, step }))),
  ];
  if (!out.length && ahead) {
    return topics
      .filter((t) => recs[t.id] && recs[t.id].lv >= 1)
      .sort((a, b) => recs[a.id].due - recs[b.id].due)
      .slice(0, 6)
      .map((t) => ({ id: t.id, mode: "review" as const }));
  }
  return out;
}
