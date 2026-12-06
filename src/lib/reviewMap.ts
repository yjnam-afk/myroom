/**
 * 회독 지도 자료 — 회독 관리를 토픽 지도처럼 과목 → 영역 → 분류 → 토픽(+하위 토픽)으로 펼친다.
 *
 * 2026-12-06 "회독관리를 토픽지도처럼 마인드맵처럼 하고싶다. 공부는 역시 서로와의 연관성이 필요" —
 * 목록으로만 보던 회독 진도를 토픽 지도 계층(topicTree) 위에 칠하고, 토픽마다 이어진 토픽
 * (상위·하위 관계, 사실상 같은 토픽, 같은 문항에 함께 나온 토픽)을 붙인다. 회독 기록은 그대로(REVIEW_TOPICS id).
 * 빌드 때 한 번 만들어 /api/review-map 으로 내보낸다(서버 전용 — 화면 묶음에 자료가 안 딸려 가게).
 */
import "server-only";
import { TOPIC_TREE, type TreeKid } from "@/data/topicTree";
import { SUBNOTES, subnoteByTitle } from "@/data/textbookSubnotes";
import { COURSE_TOPICS } from "@/data/curriculum";
import { REVIEW_TOPICS } from "@/data/reviewTopics";
import { twinOf } from "@/data/twinTopics";
import { coTopics } from "@/lib/topicCo";
import { DOMAINS } from "@/lib/domains";
import { bareKey } from "@/lib/titleNorm";

/** 이어진 토픽 — t 제목, c 과목 코드, why 까닭 */
export type RMLink = { t: string; c: string; why: string };
export type RMNode = {
  t: string;
  /** 회독 기록 열쇠(REVIEW_TOPICS id) */
  id: string;
  /** 교재 중요도 상·중·하 */
  p?: string;
  /** 0 = 분류 바로 아래 토픽, 1~ = 하위 토픽 */
  d: number;
  /** 하위 토픽이면 상위 토픽 제목과 관계·까닭 */
  up?: string;
  rel?: string;
  why?: string;
  /** 사실상 같은 토픽 · 같은 문항에 함께 나온 토픽(많은 순, 5개까지) */
  co: RMLink[];
};
export type RMGroup = { name: string; nodes: RMNode[] };
export type RMArea = { name: string; groups: RMGroup[] };
export type RMCourse = { code: string; label: string; areas: RMArea[] };

const COURSE = new Map(SUBNOTES.map((s) => [s.title, s.course]));
const REVIEW_ID = new Map(REVIEW_TOPICS.map((t) => [bareKey(t.title), t.id]));

let cache: RMCourse[] | null = null;

export function reviewMap(): RMCourse[] {
  if (cache) return cache;
  const out: RMCourse[] = [];
  for (const dom of DOMAINS) {
    const code = dom.code;
    const pri = new Map((COURSE_TOPICS[code] ?? []).map((t) => [t.title, t.priority as string]));
    const node = (title: string, d: number, up?: { t: string; k: TreeKid }): RMNode => {
      const real = subnoteByTitle(title)?.title ?? title;
      const key = bareKey(real);
      const id = REVIEW_ID.get(key) ?? `tb-${COURSE.get(real) ?? code}-${key}`;
      const co: RMLink[] = [];
      const seen = new Set<string>([real]);
      const tw = twinOf(real);
      if (tw && COURSE.has(tw.title)) {
        co.push({ t: tw.title, c: COURSE.get(tw.title)!, why: "사실상 같은 토픽" });
        seen.add(tw.title);
      }
      for (const x of coTopics(real)) {
        if (co.length >= 5) break;
        if (x.n < 2 || seen.has(x.title) || !COURSE.has(x.title)) continue;
        seen.add(x.title);
        co.push({ t: x.title, c: COURSE.get(x.title)!, why: `같은 문항 ${x.n}번` });
      }
      return {
        t: real,
        id,
        p: pri.get(title) ?? pri.get(real),
        d,
        ...(up ? { up: subnoteByTitle(up.t)?.title ?? up.t, rel: up.k.rel, why: up.k.why } : {}),
        co,
      };
    };
    const areas: RMArea[] = [];
    for (const a of TOPIC_TREE[code] ?? []) {
      const groups: RMGroup[] = [];
      for (const g of a.groups) {
        const nodes: RMNode[] = [];
        const walk = (parent: string, kids: TreeKid[], d: number) => {
          for (const k of kids) {
            nodes.push(node(k.t, d, { t: parent, k }));
            if (k.kids?.length) walk(k.t, k.kids, d + 1);
          }
        };
        for (const it of g.items) {
          if (typeof it === "string") nodes.push(node(it, 0));
          else {
            nodes.push(node(it.t, 0));
            walk(it.t, it.kids, 1);
          }
        }
        groups.push({ name: g.name, nodes });
      }
      areas.push({ name: a.name, groups });
    }
    out.push({ code, label: dom.label, areas });
  }
  cache = out;
  return out;
}
