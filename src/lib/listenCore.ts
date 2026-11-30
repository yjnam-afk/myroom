/**
 * 듣기에서 같이 쓰는 것 — 토픽 한 개의 「카드」(읽을 문장 묶음), 목소리 고르기, 글 다듬기.
 * 지하철 읽기 화면의 단추(ListenPlayer)와 「🎧 듣기」 화면(app/listen)이 같이 쓴다. 자료를 import 하지 않는다(클라이언트 묶음에 딸려 들어가도 가볍게).
 */
export type DrillTopic = {
  /** 소리로 읽을 토픽 이름 — 제목에서 영문 풀이 괄호만 뗀 것(「RAN Sharing」「캐시 메모리의 사상 방식」) */
  n: string;
  /** 답안용 짧은 정의 — 두 개념 토픽은 비어 있다(개념마다 정의를 읽는다) */
  d: string;
  /** 특징 */
  f: string[];
  /** 교재 키워드 */
  k: string[];
  /** 두 개념 토픽의 [이름, 정의] */
  c: [string, string][];
  /** 표 — [표 이름, 외울 이름들, 두음, 이름마다 설명(앞의 표 두 장만), 이름마다 묶음] */
  l: [string, string[], (string | null)?, (string[] | null)?, (string[] | null)?][];
  /** 비교표 — [표 이름, 비교 대상들, [비교 기준, 대상마다 값][]]. 외울 표가 거의 없는 토픽에서 읽는다 */
  x?: [string, string[], [string, string[]][]][];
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
  // 2026-11-30 사용자가 여러 목소리를 들어 보고 「유나 목소리 빼곤 다 개떡같네」 — 유나가 있으면 유나다(좋다는 뜻은 아니고 그중 낫다는 것)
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

/** 읽기 좋게 — 화면 기호를 쉼으로. 2026-11-30 전수 검수: 「→」를 「다음」으로 읽어 말이 끊겼고(「Ring 3, 다음 0」), 「/」를 쉼표로 바꿔 「I, O」「TCP, IP」「N, 2」가 됐다 */
export const clean = (s0: string) =>
  // 화살표가 하나뿐이면 「에서」(바깥→안쪽 의존 · Ring 3→0 · IP→MAC), 여럿이면 차례라 쉼으로(요청→승인→실행)
  ((s0.match(/→|⇒|➜/g) ?? []).length === 1 ? s0.replace(/\s*(?:→|⇒|➜)\s*/, "에서 ") : s0)
    .replace(/\s+/g, " ")
    .replace(/\s[—–-]\s/g, ", ")
    // 부등호 — 「왜도 < 0」 → 「왜도 0 미만」
    .replace(/\s*<\s*(-?\d+(?:\.\d+)?)/g, " $1 미만")
    .replace(/\s*>\s*(-?\d+(?:\.\d+)?)/g, " $1 초과")
    .replace(/([가-힣])\s*=\s*(-?\d+(?:\.\d+)?)(?![\d.]*\s*[+\-*/×])/g, "$1 $2")
    // 분수 — 2/3 → 3분의 2, N/2 → 2분의 N. 낱말 사이 빗금(I/O · TCP/IP · HTTP/3 · S/W)은 띄어 읽는다
    .replace(/(^|[^0-9A-Za-z.])(\d+|[A-Za-z])\/(\d+)(?![0-9A-Za-z])/g, "$1$3분의 $2")
    .replace(/([0-9A-Za-z])\/(?=[0-9A-Za-z])/g, "$1 ")
    .replace(/\s[·•]\s/g, ", ")
    .replace(/[·•]/g, " ")
    .replace(/[|/]/g, ", ")
    .replace(/\s*(?:→|⇒|➜|▶|↔|⇔)\s*/g, ", ")
    .replace(/↑/g, " 증가 ")
    .replace(/↓/g, " 감소 ")
    .replace(/²/g, " 제곱").replace(/³/g, " 세제곱").replace(/ⁿ/g, "의 n 제곱")
    .replace(/[*_`「」『』\[\]●◉◇◆■□▲△○◎★☆※]/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/,(\s*,)+/g, ",")
    // 짝 없는 닫는 괄호 — 「장점) 기울기 소실 방지」「예) 사원, 물품」 → 쉼으로
    .replace(/^([^(（]*?)([가-힣A-Za-z]{1,4})[)）]\s*/, "$1$2, ")
    .replace(/(,\s*)([가-힣A-Za-z]{1,4})[)）]\s+(?![^(（]*[)）])/g, "$1$2, ")
    .replace(/^[,\s]+|[,\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
/** 짝이 안 맞는 괄호 조각(「큐)」)은 뗀다 */
const balance = (s: string) => {
  const o = (s.match(/[(（]/g) ?? []).length;
  const c = (s.match(/[)）]/g) ?? []).length;
  return o === c ? s : s.replace(/[()（）]/g, " ").replace(/\s+/g, " ").trim();
};
/** 주입에서는 괄호 속 영문 병기를 읽지 않는다 — 「상호 배제 (Mutual Exclusion)」 → 「상호 배제」. 수식 괄호(O(n log n) · (k+1)-항목)와 떼면 이름이 안 남는 것은 그대로 */
export const core = (s: string) => {
  const b = balance(s);
  const x = b.replace(/\s*[(（]([^)）]*)[)）]/g, (m, inn: string) => (/^\s*(?:[nkmN]\b|\d)|[+=<>^²*]|\blog/.test(inn) ? m : "")).replace(/\s+/g, " ").trim();
  return Array.from(x.replace(/\s/g, "")).length >= 2 ? x : b;
};
/** 이름들을 한 줄로 — 괄호를 떼면 같은 말이 되는 이름(「Dynamic(Simple 방식)」「Dynamic(Step 방식)」)은 괄호 속까지 읽는다 */
export const list = (xs: string[]) => {
  const cs = xs.map(core);
  return xs.map((x, i) => clean(cs.indexOf(cs[i]) !== cs.lastIndexOf(cs[i]) ? balance(x).replace(/[()（）]/g, " ").replace(/\s+/g, " ").trim() : cs[i])).join(", ");
};
/**
 * 조사 고르기 — 받침이 있으면 a(은), 없으면 b(는). 영문·숫자로 끝나면 소리로 어림한다.
 * 대문자 약어는 글자 이름(L 엘 · M 엠 · N 엔 · R 알 → 은), 낱말은 끝소리(Level · Scrum · Sharing · Table · Set → 은, Layer · Matter · Agent → 는).
 */
export const josa = (w: string, a: string, b: string) => {
  const t = w.trim().replace(/[)）\]"'’”.]+$/, "");
  const ch = t.slice(-1);
  const c = ch.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? a : b;
  if (/\d/.test(ch)) return /[013678]/.test(ch) ? a : b;
  const word = t.match(/[A-Za-z]+$/)?.[0] ?? "";
  if (!word) return b;
  if (word.length <= 5 && word === word.toUpperCase()) return /[LMNR]$/.test(word) ? a : b;
  return /(ng|[lmn]|[lmn]e|[aeiou]c?[ptkbg])$/i.test(word) && !/(er|or|ar)$/i.test(word) ? a : b;
};
const flatKey = (x: string) => x.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
/**
 * 표 이름 앞에 토픽 이름 — 다시 들을 때 무엇의 표인지 알게. 표 이름에 토픽 이름(의 낱말)이 이미 들어 있으면 되풀이하지 않는다
 * (「커널의 커널의 주요 역할」 · 「공공부문 SaaS 이용가이드 라인의 공공부문 SaaS 이용 절차」 · 「레이더의 라이다 동작 방식」이 되지 않게)
 */
export const capOf = (name: string, cap: string) => {
  const c = flatKey(cap);
  const words = name.split(/[\s,&/·]+|(?<=[가-힣])[와과](?=\s)/).map(flatKey).filter((x) => Array.from(x).length >= 2);
  return c.includes(flatKey(name)) || words.some((x) => c.includes(x)) ? cap : `${name}의 ${cap}`;
};
/** 소리로 못 읽는 글 — 수식·부등호가 든 칸은 읽지 않는다 */
const FORMULA = /[=<>≤≥∑√∂θ×÷]|\bO\(|[A-Za-z)]\s*\+\s*[A-Za-z(]/;
/** 소리로 읽을 토픽 이름 — 제목에서 영문 풀이 괄호만 뗀다. 한글뿐인 괄호(「데이터(웨어하우스, 레이크 …)」)는 풀어서 읽는다 */
export const sayName = (title: string) => {
  const x = title
    .replace(/\s*[(（]([^)）]*)[)）]\s*/g, (_m, inn: string) => (/[가-힣]/.test(inn) && !/[A-Za-z]|\d+년/.test(inn) ? ` ${inn} ` : " "))
    .replace(/\s+/g, " ")
    .replace(/ (?=[,\-]\S)/g, "")
    .replace(/ ,/g, ",")
    .trim();
  return x ? x : title;
};

/**
 * 토픽 한 개의 카드 — 읽을 문장들.
 *   level 0 핵심 = 정의(개념별 정의) + 특징 + **표 전부의 항목 이름**(+ 교재 두음). 읽을 표가 거의 없으면 비교표 · 교재 키워드
 *   level 1 보통 = + 리드문 · 결론
 *   level 2 전부 = + 개념도 틀 · 표 항목마다 설명 · 비교표 · 키워드
 * (2026-11-30 "듣기에 적힌 내용이 좀 부실한데" — 핵심이 정의와 첫 표 하나뿐이었다. 특징과 나머지 표의 항목을 핵심에 넣었다.)
 * 같은 level 이면 들을 때마다 글자가 같다(같은 문장이 되풀이돼야 귀에 남는다). 붙이는 말은 「은/는 … 입니다」「특징은」「…에는 … 있습니다」「두음은」「키워드는」「결론은」뿐이다.
 * (2026-11-30 "듣기 정말 부자연스럽네" — 「X는, a, b, c.」처럼 명사로 뚝 끊기는 줄을 「X는 a, b, c입니다.」로 말로 맺고, 정의는 답안용으로 줄인 것 대신 교재 정의 문장 그대로 읽는다.)
 * 같은 날 전수 검수(715토픽)에서 나온 것: 묶음이 있는 표는 묶음을 먼저 읽고(두음이 대개 묶음을 가리킨다) 묶음마다 이름을 읽는다 ·
 * 한 칸의 설명은 그 칸의 이름들을 묶어 한 번만 읽는다 · 두 개념 토픽은 토픽 정의 줄 없이 개념마다 읽는다.
 */
/** 문장 끝 — 명사로 끝나면 「입니다」를 붙여 말로 맺는다. 이미 서술어로 끝난 글(「…한다」「…없음」)은 그대로 */
const fin = (t: string) => (/(다|있음|없음|함|됨)$/.test(t) ? `${t}.` : `${t}입니다.`);
export function cardLines(d: DrillTopic, level: number): string[] {
  const name = clean(d.n);
  const one: string[] = [];
  const say = (subject: string, text: string) => one.push(`${subject}${josa(subject, "은", "는")} ${fin(text)}`);
  if (level >= 1 && d.h) one.push(`${clean(core(d.h))}.`);
  if (d.d) say(name, clean(d.d));
  else if (!(level >= 1 && d.h)) one.push(fin(name));
  for (const [cn, cd] of d.c) {
    // 토픽 정의와 글자까지 같은 개념 정의는 한 번만(접근 제어/접근 통제)
    if (flatKey(cd) === flatKey(d.d)) continue;
    say(clean(core(cn)), clean(cd));
  }
  if (d.f.length) one.push(`특징은 ${fin(d.f.map(clean).join(", "))}`);
  if (level >= 2 && d.e?.[0]) one.push(`개념도는 ${clean(d.e[0])} 틀입니다.`);
  let tables = 0;
  const heard = new Set<string>();
  for (const [cap, names, mn, descs, groups] of d.l) {
    const c = clean(cap);
    // 표 이름이 「특징」뿐이면 위의 특징 줄과 겹친다(AI RMF). 이름이 글자까지 같은 표가 또 나오면 한 번만(AI Ready Data)
    const sig = names.map(flatKey).join("|");
    if ((flatKey(c) === "특징" && d.f.length) || heard.has(sig)) continue;
    heard.add(sig);
    tables++;
    const descOf = (i: number) => (level >= 2 && descs?.[i] && !FORMULA.test(descs[i]) ? clean(descs[i]) : "");
    /** 이름들을 읽고, 「자세히」에서는 설명을 붙인다 — 같은 설명을 나눠 가진 이름들(한 칸에 든 이름)은 묶어 한 번만 */
    const details = (idx: number[]) => {
      for (let k = 0; k < idx.length; ) {
        const dsc = descOf(idx[k]);
        let j = k + 1;
        while (j < idx.length && dsc && descOf(idx[j]) === dsc) j++;
        const who = list(idx.slice(k, j).map((i) => names[i]));
        const line = `${who}${josa(who, "은", "는")} ${fin(dsc)}`;
        // 묶음마다 되풀이되는 이름의 같은 설명은 한 번만(TCP 혼잡제어 Tahoe · Reno 의 Congestion Avoidance)
        if (dsc && !one.includes(line)) one.push(line);
        k = j;
      }
    };
    const order: string[] = [];
    const by = new Map<string, number[]>();
    names.forEach((_n, i) => {
      const g = groups?.[i] ?? "";
      if (!by.has(g)) {
        by.set(g, []);
        order.push(g);
      }
      by.get(g)!.push(i);
    });
    const head = capOf(name, c);
    const mnLine = () => mn && one.push(`두음은 ${mn}입니다.`);
    if (groups && order.length >= 2 && order.every(Boolean) && order.some((g) => by.get(g)!.length >= 2)) {
      // [묶음 | 이름 | 설명] — 묶음을 먼저, 그다음 묶음마다 이름(「정책수립에는 컨설팅, 조직구성이 있습니다」)
      say(head, list(order));
      mnLine();
      for (const g of order) {
        const idx = by.get(g)!;
        const gs = clean(core(g));
        const in1 = list(idx.map((i) => names[i]));
        // 묶음에 이름이 하나이고 묶음 이름과 같은 말이면 또 읽지 않는다
        if (!(idx.length === 1 && flatKey(names[idx[0]]) === flatKey(g))) one.push(`${gs}에는 ${in1}${josa(in1, "이", "가")} 있습니다.`);
        details(idx);
      }
    } else {
      // 묶음마다 이름이 하나뿐이면 「묶음 이름」으로 붙여 읽는다(DRDoS 의 프로토콜 · APT 의 단계)
      const shown = names.map((n, i) => (groups?.[i] && order.length >= 2 && flatKey(groups[i]) !== flatKey(n) && !flatKey(n).includes(flatKey(groups[i])) ? `${core(groups[i])} ${core(n)}` : n));
      say(head, list(shown));
      mnLine();
      details(names.map((_n, i) => i));
    }
  }
  // 비교표 — 외울 표가 거의 없는 토픽(비교가 곧 내용인 토픽)은 핵심에서도 첫 비교표를 읽는다. 「기준, A는 값, B는 값입니다」
  const cmp = (d.x ?? []).slice(0, level >= 2 ? 2 : tables <= 1 ? 1 : 0);
  for (const [cap, heads, rows] of cmp) {
    one.push(fin(capOf(name, clean(cap))));
    for (const [label, vals] of rows.slice(0, level >= 2 ? 8 : 6)) {
      if (vals.some((v) => FORMULA.test(v))) continue;
      const parts = heads.map((h, i) => (vals[i] ? `${clean(core(h))}${josa(clean(core(h)), "은", "는")} ${clean(vals[i])}` : "")).filter(Boolean);
      if (parts.length) one.push(`${clean(core(label))}, ${fin(parts.join(", "))}`);
    }
  }
  // 읽을 표가 없는 토픽은 핵심에서도 교재 키워드를 읽는다 — 정의 한 줄로 끝나지 않게. 수식 키워드는 뺀다
  const keys = d.k.filter((k) => !FORMULA.test(k));
  if ((level >= 2 || (!tables && !cmp.length)) && keys.length) one.push(`키워드는 ${fin(list(keys))}`);
  if (level >= 1 && d.e) one.push(`결론은 ${fin(`${clean(d.e[1])}${d.e[2] ? `, ${clean(d.e[2])}` : ""}`)}`);
  return one;
}
