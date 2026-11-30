/**
 * 듣기에서 같이 쓰는 것 — 토픽 한 개의 「카드」(읽을 문장 묶음), 목소리 고르기, 글 다듬기.
 * 지하철 읽기 화면의 단추(ListenPlayer)와 「🎧 듣기」 화면(app/listen)이 같이 쓴다. 자료를 import 하지 않는다(클라이언트 묶음에 딸려 들어가도 가볍게).
 */
export type DrillTopic = {
  /** 짧은 이름 */
  n: string;
  /** 답안용 짧은 정의 */
  d: string;
  /** 특징 */
  f: string[];
  /** 교재 키워드 */
  k: string[];
  /** 두 개념 토픽의 [이름, 정의] */
  c: [string, string][];
  /** 표 — [표 이름, 외울 이름들, 두음, 이름마다 설명(앞의 표 두 장만)] */
  l: [string, string[], (string | null)?, string[]?][];
  /** 1단락 제목의 리드문 — 「자원 점유의 무한 대기, 교착상태」 */
  h?: string;
  /** 답안 틀 — [개념도 틀 이름, 3단락 유형, 3단락 대상] */
  e?: [string, string, string];
};
/** 다시 듣는 간격 — 새 토픽 하나가 끝날 때마다 이만큼 앞의 토픽을 한 번씩 */
export const LAGS = [1, 3, 7, 15];
/** 고른 목소리를 기억하는 열쇠 — v2: 예전 열쇠에는 🗣 를 눌러 보다 남은 딴 목소리가 저장돼 있을 수 있어 버렸다 */
export const VOICE_KEY = "listen-voice-v2";
export const SIZES = ["핵심", "보통", "전부"];
/** 한국어 목소리를 좋은 것부터 — 아이폰·맥의 목록 맨 앞은 로봇 같은 목소리(Eloquence)라 맨 뒤로 보낸다 */
export const voiceScore = (v: SpeechSynthesisVoice) => {
  const n = `${v.name} ${v.voiceURI}`;
  let p = 0;
  if (/natural|neural|online/i.test(n)) p += 50;
  if (/premium|프리미엄/i.test(n)) p += 40;
  if (/enhanced|고품질|향상/i.test(n)) p += 30;
  if (/siri/i.test(n)) p += 25;
  if (/google/i.test(n)) p += 20;
  // 2026-11-30 사용자가 여러 목소리를 들어 보고 「유나 목소리 빼곤 다 개떡같네」 — 유나가 있으면 무조건 유나다
  if (/yuna|유나/i.test(n)) p += 200;
  if (/sora|소라|minsu|민수|jian|지안/i.test(n)) p += 10;
  if (v.default) p += 5;
  if (/compact/i.test(n)) p -= 3;
  if (/heami/i.test(n)) p -= 10;
  if (/eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|eloquence/i.test(n)) p -= 100;
  return p;
};
export const koVoices = () =>
  window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("ko"))
    .sort((a, b) => voiceScore(b) - voiceScore(a));
export const RATES = [0.8, 1, 1.2, 1.4, 1.7];

/** 읽기 좋게 — 화면 기호를 쉼으로 */
export const clean = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .replace(/\s[—–-]\s/g, ", ")
    .replace(/[·•|/]/g, ", ")
    .replace(/→/g, ", 다음 ")
    .replace(/↔/g, ", 반대로 ")
    .replace(/[*_`「」『』\[\]]/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/,(\s*,)+/g, ",")
    .replace(/\s+/g, " ")
    .trim();
/** 주입에서는 괄호 속 영문 병기를 읽지 않는다 — 「상호 배제 (Mutual Exclusion)」 → 「상호 배제」. 한글이 안 남으면 그대로 */
export const core = (s: string) => {
  const x = s.replace(/\s*[(（][^)）]*[)）]/g, "").trim();
  return x.length >= 2 ? x : s;
};
export const list = (xs: string[]) => xs.map(core).join(", ");
/** 조사 고르기 — 받침이 있으면 a(은), 없으면 b(는). 영문·숫자로 끝나면 소리로 어림한다(Level → 은, API → 는) */
export const josa = (w: string, a: string, b: string) => {
  const ch = w.trim().slice(-1);
  const c = ch.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? a : b;
  return /[lmnrLMNR013678]/.test(ch) ? a : b;
};
/** 표 이름 앞에 토픽 이름 — 다시 들을 때 무엇의 표인지 알게. 표 이름에 이미 들어 있으면 되풀이하지 않는다(「커널, 커널의 주요 역할」) */
export const capOf = (name: string, cap: string) => (cap.replace(/\s/g, "").includes(name.replace(/\s/g, "")) ? cap : `${name} ${cap}`);


/**
 * 토픽 한 개의 카드 — 읽을 문장들.
 *   level 0 핵심 = 정의(개념별 정의) + 특징 + **표 전부의 항목 이름**(+ 교재 두음)
 *   level 1 보통 = + 리드문 · 결론
 *   level 2 전부 = + 개념도 틀 · 표 항목마다 설명 · 키워드
 * (2026-11-30 "듣기에 적힌 내용이 좀 부실한데" — 핵심이 정의와 첫 표 하나뿐이었다. 특징과 나머지 표의 항목을 핵심에 넣었다.)
 * 같은 level 이면 들을 때마다 글자가 같다(같은 문장이 되풀이돼야 귀에 남는다). 붙이는 말은 「은/는」「특징은」「두음」「키워드는」「결론은」뿐이다.
 */
export function cardLines(d: DrillTopic, level: number): string[] {
  const name = core(d.n);
  const one: string[] = [];
  if (level >= 1) one.push(`${d.h ? clean(core(d.h)) : name}.`);
  one.push(`${name}${josa(name, "은", "는")}, ${clean(d.d)}.`);
  for (const [cn, cd] of d.c) one.push(`${core(cn)}${josa(core(cn), "은", "는")}, ${clean(cd)}.`);
  if (d.f.length) one.push(`특징은, ${d.f.map(clean).join(", ")}.`);
  if (level >= 2 && d.e?.[0]) one.push(`개념도는 ${clean(d.e[0])} 틀.`);
  for (const [cap, names, mn, descs] of d.l) {
    const c = clean(cap);
    one.push(`${capOf(name, c)}${josa(c, "은", "는")}, ${list(names)}.`);
    if (level >= 2 && descs?.some(Boolean)) names.forEach((nm, i) => descs[i] && one.push(`${core(nm)}, ${clean(descs[i])}.`));
    if (mn) one.push(`두음, ${mn}.`);
  }
  if (level >= 2 && d.k.length) one.push(`키워드는, ${list(d.k)}.`);
  if (level >= 1 && d.e) one.push(`결론은 ${clean(d.e[1])}${d.e[2] ? `, ${clean(d.e[2])}` : ""}.`);
  return one;
}
