/**
 * 교재 표에서 「외울 이름」과 그 설명을 가려낸다 — 토픽 지도 갈래(mapData.autoInner)와 지하철 퀴즈(quizData)가 같이 쓴다.
 * 자료를 import 하지 않는다(클라이언트 묶음에 딸려 들어가도 가볍게).
 *
 * 2026-11-29 지도 갈래를 처음 자동으로 뽑을 때 이름 칸을 잘못 골라 「코드 커버리지 › 기술 | 설명 | Test Case」가 나왔고,
 * 퀴즈도 같은 날 「Phase-Activity-Task 를 보고 "단계별 활동 순서" 를 적으라」고 물었다(이름은 「절차」다). 두 곳이 규칙을 따로 갖고 있어서 따로 틀렸다.
 * 13과목 전수 검수에서 나온 꼴을 여기 한 곳에 모았다:
 *
 * 교재 표는 대개 네 꼴이다.
 *   ① [이름 | 설명 …]                — 1열이 이름
 *   ② [묶음 | 이름 | 설명 …]         — 서브노트를 옮길 때 「구분(새 묶음) | 항목(교재 1열) | 설명」으로 맞춘 표가 가장 많다. **외울 이름은 2열**이고 1열은 묶음이다.
 *                                       2열 칸이 여러 줄이면 줄마다 한 이름이고, 설명 칸의 같은 줄과 짝이다.
 *   ③ [구분 | A | B | C]             — 비교표. 비교 대상이 열 머리글이다
 *   ④ [A | 설명 | B | 설명]          — 두 대상을 나란히 놓은 표. 머리글이 묶음, 1·3열이 이름
 * ②와 ①은 2열 머리글·글 길이로 가른다 — 2열이 「설명·내용·표기법·사례 …」이거나 긴 글이면 ①이다.
 */
export type RawTable = { caption?: string; headers: string[]; rows: string[][] };
/** 이름 하나 — group 은 ②④의 묶음, desc 는 그 이름의 설명(없으면 빈 글) */
export type NameItem = { name: string; desc: string; group?: string };
export type TableRead = { kind: "compare"; names: string[] } | { kind: "names" | "grouped"; items: NameItem[] };

/** 2열 머리글이 이것이면 2열은 설명이다(이름 칸이 아니다) */
const DESC_ONLY = /^(설명|내용|상세|상세 ?설명|상세 ?내용|세부 ?내용|주요 ?내용|비고|의미|정의|개념|개요|표기법|예시|사례)$/;
/** 내용을 풀어 쓴 열의 머리글 — 비교표의 비교 대상이 될 수 없다 */
const GENERIC_HEAD = /설명|내용|상세|세부|특징|개요|개념|정의|의미|표기|예시|사례|장점|단점|비고|역할|기능|목적|방법|동작|원리|산출물|활동|효과|고려|필요성|Test Case|수식|공식|지표|입력|출력|결과/i;

/** 칸 글자 다듬기 — 줄바꿈은 띄어쓰기로, 앞의 차례 번호(① · 1. · 1) · (1))만 뗀다. 「14개 …」「1분 …」의 숫자는 떼지 않는다 */
export const cellName = (c: string) => (c || "").replace(/\s*\n\s*/g, " ").replace(/^(?:[①-⑳]|\(\d{1,2}\)|\d{1,2}[.)](?!\d))\s*/, "").trim();
/** 칸 안의 줄들 — 「(Pair Programming)」처럼 괄호로 시작하는 줄은 앞줄 이름의 병기라 앞줄에 붙인다 */
export function cellLines(c: string): string[] {
  const out: string[] = [];
  for (const raw of (c || "").split(/\n/)) {
    const x = raw.trim();
    if (!x) continue;
    if (/^[(（]/.test(x) && out.length) out[out.length - 1] += x;
    else out.push(cellName(x));
  }
  return out.filter(Boolean);
}
/** 앞줄이 조사·관형형으로 끝나면 한 이름이 칸 너비 때문에 접힌 것이다 — 「자원 할당의 / 불공평성」 */
export const OPEN_END = /(의|및|과|와|을|를|에|로|한|된|는|인|적|별|간|내|후|전|시|용|형|\/|·|,|-)$/;
/** 이름 칸의 줄들을 이름으로 — 설명 칸과 줄 수가 같으면 줄마다 한 이름, 아니면 한 이름이 접힌 것으로 본다 */
function nameLines(cell: string, descLines: number): string[] {
  const lines = cellLines(cell);
  if (lines.length <= 1) return lines;
  const joined: string[] = [];
  for (const x of lines) {
    if (joined.length && OPEN_END.test(joined[joined.length - 1])) joined[joined.length - 1] += " " + x;
    else joined.push(x);
  }
  if (joined.length <= 1 || joined.length === descLines) return joined;
  // 설명이 한 덩어리인데 이름만 여러 줄 — 줄마다 짧은 낱말 목록이면(품질 / 프로세스 / 도구) 그대로, 아니면 한 이름
  return descLines <= 1 && joined.length === 2 ? [joined.join(" ")] : joined;
}
/** 이름이 못 되는 칸 글자 — 어느 표에나 있는 말(정의 · 개념 · 공식 · 장점 …), 「동작방식 ①」 같은 번호 붙은 말, 클럭 번호(t0). 지도 갈래·퀴즈·듣기에서 뺀다 */
export const EMPTY_NAME = /^(설명|내용|특징|장점|단점|장단점|표기법|비고|세부|예시|사례|구분|항목|상세|역할|기능|정의|개념|개요|목적|필요성|기타|공식|수식|평가|값|동작 ?방식 ?[①-⑳\d]*|[a-zA-Z]\d)$/;
/** 풀이·예제 표 — 값을 따라가 본 표라 외울 이름이 없다 */
export const isExampleTable = (caption: string) => /예제|예시|풀이|계산|수식|산출식|공식|실시 과정|수행 과정|수행 개념도|적용 예|사례 ?\(|(^|\s)예(\s|$|:|\))/.test(caption || "");
/** 1열이 차례 번호뿐인 표인가 — 그러면 이름은 그다음 열이다 */
const NUMBER_CELL = /^(?:[①-⑳]|\(?\d{1,2}\)?[.)]?|\d{1,2}\s*단계|step\s*\d{1,2}|phase\s*\d{1,2})$/i;

/** 「묶음[잎, 잎]」 표기 풀기(손으로 바로잡은 갈래 topicInnerFix.json 의 꼴). 괄호 속 쉼표(「원천데이터(Source Data, Unlabeled Data)」)에서는 끊지 않는다 */
export function splitGroup(w: string): { group?: string; names: string[] } {
  const m = w.match(/^([^[\]]+)\[(.+)\]$/);
  if (!m) return { names: [w] };
  const names: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of m[2]) {
    if (ch === "(" || ch === "（") depth++;
    if (ch === ")" || ch === "）") depth--;
    if (ch === "," && depth === 0) {
      names.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) names.push(cur.trim());
  return { group: m[1].trim(), names };
}

/** 답안지 칸 수 — 영문·숫자·기호는 반 칸 */
const width = (s: string) => Array.from(s.replace(/\s/g, "")).reduce((a, ch) => a + (/[\x00-\x7f]/.test(ch) ? 0.5 : 1), 0);
const avgWidth = (xs: string[]) => (xs.length ? xs.reduce((a, x) => a + width(x), 0) / xs.length : 99);

/** 1열이 묶음 이름인 표의 머리글 */
const GROUP_HEAD = /^(구분|분류|측면|영역|관점|범주|계층|단계|유형|대분류|종류)$/;

export function readTable(t: RawTable, ctx = ""): TableRead {
  const H = t.headers.map((h) => (h || "").trim());
  const n = H.length;
  const cap = t.caption || "";
  if (n <= 1) return { kind: "names", items: t.rows.flatMap((r) => cellLines(r[0])).map((name) => ({ name, desc: "" })) };
  // 1열이 번호뿐이면(1 · 2 · 3 / ① ② / 1단계) 그 열을 빼고 다시 읽는다 — 이름은 그다음 열이다
  if (n >= 3 && t.rows.length >= 2 && t.rows.every((r) => NUMBER_CELL.test((r[0] || "").trim())))
    return readTable({ caption: cap, headers: H.slice(1), rows: t.rows.map((r) => r.slice(1)) }, ctx);
  const rest = (r: string[], from: number) =>
    r
      .slice(from)
      .map((c) => cellLines(c).join(", "))
      .filter(Boolean)
      .join(" / ");
  // ③ 비교표 — 표 이름에 「비교·차이」가 있거나, 열 머리글이 이 토픽의 이름·키워드일 때(ctx). 머리글만 보고는 [모델 | 유형 | 활성화함수] 같은 표와 못 가린다
  const flat = (x: string) => x.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
  const heads = H.slice(1);
  if (
    n >= 3 &&
    heads.every((h) => !GENERIC_HEAD.test(h)) &&
    (/비교|차이|대비|vs/i.test(cap) || (/^(구분|비교|비교 ?항목|항목|기준|)$/.test(H[0]) && heads.filter((h) => flat(h).length >= 2 && flat(ctx).includes(flat(h.replace(/\s*[(（].*$/, "")))).length * 2 >= heads.length))
  )
    return { kind: "compare", names: heads.map(cellName) };
  // ④ 두 대상을 나란히 — [A | 설명 | B | 설명]
  if (n === 4 && DESC_ONLY.test(H[1]) && DESC_ONLY.test(H[3]) && !DESC_ONLY.test(H[0]) && !DESC_ONLY.test(H[2]))
    return {
      kind: "grouped",
      items: [0, 2].flatMap((c) => t.rows.map((r) => ({ group: cellName(H[c]), name: cellName(r[c]), desc: cellLines(r[c + 1]).join(", ") })).filter((x) => x.name)),
    };
  // ② 묶음 | 이름 | 설명 — 2열이 이름 칸일 때: 2열 머리글이 설명이 아니고, 2열 글이 짧고, 3열(설명)보다 뚜렷이 짧거나 1열이 묶음(되풀이·「구분」)일 때
  if (n >= 3 && !DESC_ONLY.test(H[1])) {
    const col1 = t.rows.flatMap((r) => nameLines(r[1], cellLines(r[2] ?? "").length));
    const col2 = t.rows.flatMap((r) => cellLines(r[2] ?? ""));
    const a1 = avgWidth(col1);
    const a2 = avgWidth(col2);
    const repeats = new Set(t.rows.map((r) => cellName(r[0]))).size < t.rows.length;
    // 끝 열이 「설명」이면 [묶음 | 이름 | 설명] 꼴이다 — 이름이 길어도(「오프라인 증류(Offline Distillation)」) 2열이 이름
    const lastIsDesc = DESC_ONLY.test(H[n - 1]);
    if (col1.length && (lastIsDesc || (a1 <= 24 && (a1 <= a2 * 0.85 || ((repeats || GROUP_HEAD.test(H[0])) && a1 <= 12))))) {
      const items: NameItem[] = [];
      for (const r of t.rows) {
        const group = cellName(r[0]);
        const descs = cellLines(r[2] ?? "");
        const names = nameLines(r[1], descs.length);
        const tail = rest(r, 3);
        names.forEach((name, i) => {
          const d = names.length === descs.length ? descs[i] : descs.join(", ");
          items.push({ group, name, desc: [d, names.length === 1 ? tail : ""].filter(Boolean).join(" / ") });
        });
      }
      return { kind: "grouped", items };
    }
  }
  // ① 이름 | 설명
  return { kind: "names", items: t.rows.map((r) => ({ name: cellName(r[0]), desc: rest(r, 1) })).filter((x) => x.name) };
}
