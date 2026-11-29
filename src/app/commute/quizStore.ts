/**
 * 지하철 퀴즈 기록 — 토픽마다 「어디까지 배웠나 · 다음에 언제 다시 물을까」를 브라우저에만 적어 둔다.
 * 자료(교재·문제은행)를 가져오지 않는다 — 과목 고르는 화면과 퀴즈 화면이 같이 쓴다.
 *
 * 새 토픽은 「배우기」 네 걸음(짧게 읽고 방금 읽은 것만 답한다)을 한자리에서 끝낸다 — st 가 끝낸 걸음 수.
 * 배우기를 끝내면 lv 1. 그 뒤로는 날을 띄워 가며 한 문제씩 다시 묻는다:
 *   lv1 다음 날 정의 핵심어·특징 적기 → lv2 이틀 뒤 표 항목(설명 보고) → lv3 나흘 뒤 교재 키워드·표 항목(표 이름만 보고) → lv4 이레 뒤 백지로 쓰기 → lv5 외움(그 뒤 두 주, 두 배씩)
 * 키워드의 80%를 못 맞히면 그 단계에 머물고 오늘 다시 묻는다.
 */
export const QUIZ_KEY = "commute-quiz-v2";
export const MAX_LV = 5;
/** 그 단계에 오른 뒤 다음에 물을 때까지의 날 수 */
export const GAP = [0, 1, 2, 4, 7, 14];

export type Rec = { lv: number; st?: number; due: number; gap: number; ok: number; no: number };
export type Store = Record<string, Record<string, Rec>>;

/** 오늘(그 사람 시간대) 날짜 번호 */
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

export function loadStore(): Store {
  try {
    const raw = window.localStorage.getItem(QUIZ_KEY);
    return raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    return {};
  }
}
export function saveStore(s: Store) {
  try {
    window.localStorage.setItem(QUIZ_KEY, JSON.stringify(s));
  } catch {
    /* 저장을 못 해도 푸는 데는 지장 없다 */
  }
}

/** 배우기 한 걸음을 끝냈다 — 마지막 걸음이면 lv 1 이 되고 내일 다시 묻는다 */
export function learned(r: Rec | undefined, steps: number, day: number): Rec {
  const st = (r?.st ?? 0) + 1;
  if (st >= steps) return { lv: 1, due: day + GAP[1], gap: GAP[1], ok: r?.ok ?? 0, no: r?.no ?? 0 };
  return { lv: 0, st, due: day, gap: 0, ok: r?.ok ?? 0, no: r?.no ?? 0 };
}
/** 다시 물었을 때 맞혔다 */
export function pass(r: Rec | undefined, day: number): Rec {
  const lv = r?.lv ?? 1;
  if (lv >= MAX_LV) {
    const gap = Math.min(60, Math.max(GAP[MAX_LV], (r?.gap ?? GAP[MAX_LV]) * 2));
    return { lv: MAX_LV, due: day + gap, gap, ok: (r?.ok ?? 0) + 1, no: r?.no ?? 0 };
  }
  const next = lv + 1;
  return { lv: next, due: day + GAP[next], gap: GAP[next], ok: (r?.ok ?? 0) + 1, no: r?.no ?? 0 };
}
/** 다시 물었을 때 틀렸다 — 외웠던 토픽은 두 단계 내려가고, 나머지는 그 단계에 머문다. 오늘 다시 묻는다 */
export function fail(r: Rec | undefined, day: number): Rec {
  const lv = r?.lv ?? 1;
  return { lv: lv >= MAX_LV ? MAX_LV - 2 : lv, due: day, gap: 0, ok: r?.ok ?? 0, no: (r?.no ?? 0) + 1 };
}

/** 과목 한 개의 진행 — 외움 · 익히는 중 · 오늘 다시 볼 것 */
export function tally(recs: Record<string, Rec> | undefined, ids: string[], day: number) {
  let done = 0, learning = 0, due = 0;
  for (const id of ids) {
    const r = recs?.[id];
    if (!r) continue;
    if (r.lv >= MAX_LV) done++;
    else learning++;
    if (r.lv >= 1 && r.due <= day) due++;
  }
  return { done, learning, due, fresh: ids.length - done - learning };
}
