/**
 * 과목별 묶음 진도 — 「매일 5문제」「정의 쓰기」가 같이 쓴다(자료를 import 하지 않는다 — 화면 묶음에 넣어도 가볍다).
 *
 * 기록 꼴(브라우저 localStorage): 과목 → 묶음 번호 → { d 처음 손댄 날, done 칸을 다 채운 날, full 전부 「썼다」, s 항목별 ok·no, swap }.
 * 과목마다 진도가 따로다 — 칸을 다 채운 묶음의 다음 묶음이 다음 날 그 과목의 「오늘 몫」이 된다.
 */
export type Mark = "ok" | "no";
export type SetLog = { d: string; done?: string; full?: boolean; s?: Record<string, Mark>; swap?: Record<string, number> };
export type Logs = Record<string, SetLog>;
export type Store = { dom?: string; sets: Record<string, Logs> };

export const loadStore = (key: string): Store => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "{}") as Partial<Store>;
    return { dom: v.dom, sets: v.sets ?? {} };
  } catch {
    return { sets: {} };
  }
};
export const saveStore = (key: string, s: Store) => {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    /* 저장이 막힌 브라우저 — 화면은 그대로 쓴다 */
  }
};

export const pad2 = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const shiftDay = (date: string, by: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return ymd(new Date(y, m - 1, d + by));
};

/** 손댄 묶음 가운데 가장 뒤 번호(없으면 -1) */
export const hiOf = (logs: Logs | undefined) => Object.keys(logs ?? {}).reduce((m, k) => Math.max(m, Number(k)), -1);
/** 오늘 풀 묶음 — 끝낸 묶음이 어제까지 것이면 그다음, 덜 끝냈거나 오늘 끝낸 것이면 그 묶음 */
export function curOf(logs: Logs | undefined, today: string): number {
  const hi = hiOf(logs);
  if (hi < 0) return 0;
  const done = logs![String(hi)].done;
  return done && done < today ? hi + 1 : hi;
}
/** 열어 볼 수 있는 가장 뒤 묶음 — 마지막 묶음을 끝냈으면 그다음까지 */
export function lastOf(logs: Logs | undefined): number {
  const hi = hiOf(logs);
  if (hi < 0) return 0;
  return logs![String(hi)].done ? hi + 1 : hi;
}
export const doneCount = (logs: Logs | undefined) => Object.values(logs ?? {}).filter((l) => l.done).length;
const allLogs = (store: Store) => Object.values(store.sets).flatMap((l) => Object.values(l));
/** 그날 칸을 다 채운 묶음 수 */
export const setsOn = (store: Store, date: string) => allLogs(store).filter((l) => l.done === date).length;
/** 그날 전부 「썼다」로 끝낸 묶음이 있나 */
export const fullOn = (store: Store, date: string) => allLogs(store).some(
    (l) => l.done === date && (l.full ?? (Object.keys(l.s ?? {}).length > 0 && Object.values(l.s ?? {}).every((v) => v === "ok"))),
  );
/** 전부 「썼다」로 끝낸 날이 오늘(아직이면 어제)부터 며칠 이어졌나 */
export function streakOf(store: Store, today: string): number {
  let d = fullOn(store, today) ? today : shiftDay(today, -1);
  let n = 0;
  while (fullOn(store, d)) {
    n++;
    d = shiftDay(d, -1);
  }
  return n;
}

/**
 * 묶음 하나의 기록을 고친 새 저장 꼴을 돌려준다.
 * `ids` = 지금 그 묶음에 보이는 항목들 — 전부 표시되면 끝낸 날(done)·전부 썼다(full)를 적고, 표시가 하나도 없으면 기록을 지운다.
 */
export function withLog(prev: Store, dom: string, i: number, today: string, ids: (l: SetLog) => string[], fn: (l: SetLog) => SetLog): Store {
  const mine = { ...(prev.sets[dom] ?? {}) };
  const l = fn(mine[String(i)] ?? { d: today });
  const now = ids(l);
  if (now.length > 0 && now.every((id) => l.s?.[id])) {
    l.done = l.done ?? today;
    l.full = now.every((id) => l.s?.[id] === "ok");
  } else {
    delete l.done;
    delete l.full;
  }
  if (!Object.keys(l.s ?? {}).length && !Object.keys(l.swap ?? {}).length) delete mine[String(i)];
  else mine[String(i)] = l;
  return { ...prev, sets: { ...prev.sets, [dom]: mine } };
}
