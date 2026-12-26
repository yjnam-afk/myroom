"use client";

/**
 * 문항 카드에 붙는 무거운 것(답안지 템플릿 · 관련 토픽 칩 · 해설·모범답안) — 한 번 계산한 것은 기억하고, 처음 계산은 한 장씩 나눠 한다.
 *
 * 2026-12-26 "문제은행, 기출문제에서 키워드 검색할때 너무 렉이 심해" — 검색창에 한 글자 칠 때마다 보이는 20문항의
 * 답안 찾기(`answersForQuestion`)를 화면을 그리는 도중에 다시 계산했다(PC 에서 20문항 0.3초 · 처음엔 1.5초, 휴대폰은 몇 배).
 * 이제 카드는 문제 글부터 그리고, 칩·답안은 차례를 기다렸다가 한 장씩 계산해 붙인다. 같은 문항은 다시 계산하지 않는다.
 */
import { useEffect, useState } from "react";
import type { PeerAnswer } from "@/data/peerAnswers";
import { answersForQuestion, isSameQuestion, topicChips } from "@/lib/questionAnswers";
import { matchSubnoteTitle } from "@/lib/matchSubnote";

export type QuestionExtras = { tpl?: string; chips: string[]; peers: PeerAnswer[]; same: string[] };
type QLike = { id: string; text: string; period: string };

const cache = new Map<string, QuestionExtras>();
const keyOf = (q: QLike) => `${q.id}|${q.period}`;

function compute(q: QLike): QuestionExtras {
  const k = keyOf(q);
  const hit = cache.get(k);
  if (hit) return hit;
  const peers = answersForQuestion(q.text, q.id, q.period);
  const ex: QuestionExtras = {
    tpl: matchSubnoteTitle(q.text),
    chips: topicChips(q.text),
    peers,
    same: peers.filter((a) => isSameQuestion(a, q.text, q.id)).map((a) => a.id),
  };
  cache.set(k, ex);
  return ex;
}

// 한 번에 하나씩 — 사이사이 화면이 입력·스크롤을 받는다
const queue: (() => void)[] = [];
let running = false;
function pump() {
  if (running) return;
  running = true;
  const step = () => {
    const job = queue.shift();
    if (!job) {
      running = false;
      return;
    }
    job();
    setTimeout(step, 0);
  };
  setTimeout(step, 0);
}
function schedule(job: () => void): () => void {
  queue.push(job);
  pump();
  return () => {
    const i = queue.indexOf(job);
    if (i >= 0) queue.splice(i, 1);
  };
}

/** 문항의 템플릿·칩·답안. 아직 계산 전이면 undefined(곧 채워진다) */
export function useQuestionExtras(q: QLike): QuestionExtras | undefined {
  const [ex, setEx] = useState<QuestionExtras | undefined>(() => cache.get(keyOf(q)));
  useEffect(() => {
    const hit = cache.get(keyOf(q));
    if (hit) {
      setEx(hit);
      return;
    }
    setEx(undefined);
    return schedule(() => setEx(compute(q)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.id, q.period]);
  return ex;
}
