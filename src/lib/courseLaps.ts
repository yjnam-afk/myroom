/**
 * 과목 한 바퀴 — 하루에 과목 하나를 통째로 돌고, 13과목을 계속 되풀이한다.
 *
 * 2026-12-06 "회독관리는 하루에 한 도메인을 한번에 할거야. 계속계속 반복할거야".
 * 과목마다 몇 바퀴 돌았는지(laps)와 마지막으로 돈 날(lastAt), 오늘 돌고 있는 과목의 체크(today)를 이 브라우저에 적는다.
 * 토픽을 체크하면 그 토픽의 회독도 +1 된다(회독 기록 info-pe-review-v1). 체크를 풀면 체크 전 회독 기록으로 되돌린다.
 * 과목의 토픽을 다 체크하면 그 과목이 한 바퀴 오른다.
 */
import { isBrowser } from "@/lib/browser";
import type { ReviewItem } from "@/lib/storage";

export type CourseLap = {
  laps: number;
  /** 마지막으로 한 바퀴를 끝낸 날(YYYY-MM-DD) */
  lastAt?: string;
  /** 오늘(또는 마지막으로) 돌던 기록 — 토픽 id → 체크 전 회독 기록(없었으면 null) */
  today?: { date: string; marks: Record<string, ReviewItem | null>; done?: boolean };
};
export type CourseLaps = Record<string, CourseLap>;

const KEY = "info-pe-course-laps-v1";

/** 이 사람 시간대의 오늘 날짜 */
export function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function loadLaps(): CourseLaps {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CourseLaps) : {};
  } catch {
    return {};
  }
}

export function saveLaps(v: CourseLaps) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* 저장이 막혀 있으면 화면만 바뀐다 */
  }
}

/** 오늘 이 과목에서 체크한 토픽 id 들 */
export function todayMarks(l: CourseLaps, code: string, date = todayKey()): Set<string> {
  const t = l[code]?.today;
  return new Set(t && t.date === date ? Object.keys(t.marks) : []);
}

/** 오늘 이 과목을 다 돌았나 */
export const doneToday = (l: CourseLaps, code: string, date = todayKey()) =>
  !!(l[code]?.today?.date === date && l[code]?.today?.done);

/**
 * 오늘 돌 과목 — 오늘 돌다 만 과목이 있으면 그것, 아니면 바퀴 수가 가장 적은 과목,
 * 같으면 오래전에 돈 과목(안 돈 과목이 먼저), 그것도 같으면 커리큘럼 차례.
 */
export function suggestCourse(l: CourseLaps, codes: string[], date = todayKey()): string {
  const going = codes.find((c) => l[c]?.today?.date === date && !l[c]?.today?.done && Object.keys(l[c]!.today!.marks).length);
  if (going) return going;
  const rest = codes.filter((c) => !doneToday(l, c, date));
  const pool = rest.length ? rest : codes;
  return [...pool].sort(
    (a, b) =>
      (l[a]?.laps ?? 0) - (l[b]?.laps ?? 0) ||
      (l[a]?.lastAt ?? "").localeCompare(l[b]?.lastAt ?? "") ||
      codes.indexOf(a) - codes.indexOf(b),
  )[0];
}

/**
 * 토픽 체크를 켜고 끈다. prev = 체크 전 회독 기록(켤 때). all = 이 과목 토픽 id 전부.
 * 돌려주는 값: 새 바퀴 기록과, 끌 때 되돌릴 회독 기록(restore — 없던 것이면 null).
 */
export function toggleMark(
  l: CourseLaps,
  code: string,
  id: string,
  prev: ReviewItem | null,
  all: string[],
  date = todayKey(),
): { laps: CourseLaps; on: boolean; restore?: ReviewItem | null } {
  const cur: CourseLap = { ...(l[code] ?? { laps: 0 }) };
  const today = cur.today && cur.today.date === date ? { ...cur.today, marks: { ...cur.today.marks } } : { date, marks: {} as Record<string, ReviewItem | null> };
  let on: boolean;
  let restore: ReviewItem | null | undefined;
  if (id in today.marks) {
    restore = today.marks[id];
    delete today.marks[id];
    on = false;
    if (today.done) {
      today.done = false;
      cur.laps = Math.max(0, cur.laps - 1);
    }
  } else {
    today.marks[id] = prev;
    on = true;
  }
  if (!today.done && all.length && all.every((x) => x in today.marks)) {
    today.done = true;
    cur.laps += 1;
    cur.lastAt = date;
  }
  cur.today = today;
  return { laps: { ...l, [code]: cur }, on, restore };
}
