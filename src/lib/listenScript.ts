/**
 * 듣기 대본 — 토픽 한 개를 두 목소리가 이어 읽는 글. 소리 파일(mp3)을 만드는 재료이자 듣는 동안 화면에 보이는 글이다.
 *
 * 2026-11-30 "예전에 초기에 음성이 있었는데" · "괜찮았어. 거기서 더 자연스러운 표현만 넣어" — 8월에 지운 「오디오 강의」의 두 목소리(선히 · 인준)로 되살린다.
 * 그때 대본은 AI가 지어 썼다. 지금은 **이미 있는 글만** 잇는다:
 *   풀이(선히) = 왜 있나(topicWhy) → 어떻게 돌아가나(topicBasics.how) → 예(ex)        — 학습 길잡이
 *   정리(인준) = 교재 정의 → 특징 → 표 항목 · 두음(듣기 카드의 「핵심」 줄 — listenCore.cardLines) — 교재 서브노트
 * 풀이의 「…한다」는 「…합니다」로 바꿔 읽는다(polite — 서술어 끝만). 붙이는 말은 잇는 말뿐이다(「이번에는 …입니다」「어떻게 돌아가는지 보겠습니다」「예를 들면」「정리하겠습니다」). 토픽마다 같은 말만 되풀이되지 않게 몇 가지를 돌려 쓴다(차례로 정해져 들을 때마다 같다).
 */
import "server-only";
import { quizTopics } from "@/lib/quizData";
import { drillTopicOf, LISTEN_OPTS } from "@/lib/listenData";
import { cardLines, clean, josa } from "@/lib/listenCore";

export type ScriptPart = { /** f = 풀이(선히), m = 정리(인준) */ v: "f" | "m"; s: string[] };
export type ScriptTopic = { id: string; /** 교재 토픽 제목 */ t: string; /** 읽는 이름 */ n: string; p: string; g: string; parts: ScriptPart[] };

const OPEN = [(n: string) => `이번에는 ${n}입니다.`, (n: string) => `다음은 ${n}입니다.`, (n: string) => `${n}${josa(n, "을", "를")} 보겠습니다.`, (n: string) => `이어서 ${n}입니다.`];
const HOW = ["어떻게 돌아가는지 보겠습니다.", "동작은 이렇습니다.", "돌아가는 차례를 따라가 보겠습니다.", "어떻게 움직이는지 보면 이렇습니다."];
const EX = ["예를 들면 이렇습니다.", "예를 하나 들겠습니다.", "값을 넣어 따라가 보겠습니다."];
const SUM = ["정리하겠습니다.", "외울 것만 정리하겠습니다.", "답안에 쓸 내용을 정리하겠습니다.", "이제 정리입니다."];
/**
 * 풀이 글(「…한다 · …이다」)을 말하는 투(「…합니다 · …입니다」)로 — 정리 줄·잇는 말이 「입니다」인데 풀이만 「한다」면 한 사람이 말투를 바꾸는 것처럼 들린다.
 * 문장 끝의 서술어만 바꾼다(뜻·낱말은 그대로). 「…이룬다(환형 대기).」처럼 끝에 괄호가 붙은 문장은 괄호 앞 서술어를 바꾼다.
 */
const JONG = (ch: string) => (ch >= "가" && ch <= "힣" ? (ch.charCodeAt(0) - 0xac00) % 28 : -1);
const withJong = (ch: string, j: number) => String.fromCharCode(ch.charCodeAt(0) - JONG(ch) + j);
/** 받침 없는 말 + 「다」가 형용사·동사인 것(나머지는 명사 + 다 — 「세마포어다」 → 「세마포어입니다」) */
const ADJ = /(하|르|쁘)$|(^|[\s'"(])(크|느리|아니|싸|비싸|세|쓰|희)$|(이 아니|가 아니|도 아니|은 아니|는 아니|만은 아니)$/;
function politeEnd(body: string): string {
  if (!body.endsWith("다")) return body;
  const stem = body.slice(0, -1);
  const last = stem.slice(-1);
  const j = JONG(last);
  // 영문·숫자·괄호 뒤의 「다」 — 「PCB다」「99%다」「(교체)다」 → 「…입니다」
  if (j < 0) return /[A-Za-z0-9%)）α-ω]$/.test(last) ? `${stem}입니다` : body;
  if (stem.endsWith("이") && JONG(stem.slice(-2, -1)) !== -1) return `${stem.slice(0, -1)}입니다`; // …이다
  if (last === "는" && JONG(stem.slice(-2, -1)) > 0) return `${stem.slice(0, -1)}습니다`; // 먹는다 · 않는다
  if (j === 4) return `${stem.slice(0, -1)}${withJong(last, 17)}니다`; // 한다 · 생긴다 · 만든다 → ㅂ니다
  if (j === 8) return `${stem.slice(0, -1)}${withJong(last, 17)}니다`; // 길다 → 깁니다
  if (j > 0) return `${stem}습니다`; // 있다 · 없다 · 같다 · 했다
  if (ADJ.test(stem)) return `${stem.slice(0, -1)}${withJong(last, 17)}니다`; // 필요하다 · 다르다 · 크다 · 아니다
  return `${stem}입니다`; // 명사 + 다
}
export function polite(text: string): string {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sen) => {
      const m = sen.trim().match(/^([\s\S]*?)(\s*[(（][^()（）]*[)）])?([.!?]?)$/);
      if (!m) return sen;
      return `${politeEnd(m[1])}${m[2] ?? ""}${m[3] || "."}`;
    })
    .join(" ");
}

export function listenScript(code: string): ScriptTopic[] {
  return quizTopics(code, LISTEN_OPTS).map((q, i) => {
    const card = drillTopicOf(q, false);
    const name = clean(card.n);
    const talk: string[] = [OPEN[i % OPEN.length](name)];
    if (q.why) talk.push(polite(clean(q.why)));
    if (q.how.length) talk.push(HOW[i % HOW.length], ...q.how.map((x) => polite(clean(x))));
    if (q.ex) talk.push(EX[i % EX.length], polite(clean(q.ex)));
    const sum = [SUM[i % SUM.length], ...cardLines(card, 0)];
    return { id: `${code}:${q.id}`, t: q.title, n: name, p: q.priority ?? "", g: q.group, parts: [{ v: "f", s: talk }, { v: "m", s: sum }] };
  });
}
