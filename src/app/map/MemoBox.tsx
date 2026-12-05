"use client";

import { type MapTopic, innerOf } from "./mapData";

/** 교재 밖 토픽의 정의·특징 — 서버(map/page.tsx)가 해설집·모범답안에서 옮긴 정리나 기필반 카드에서 골라 넘긴다 */
export type ExamMemo = { d: string; l?: string; f?: string[]; from: string };

const plain = (s: string) => s.replace(/\*\*/g, "").replace(/\s*\n\s*/g, " ").trim();

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <span className="mt-0.5 w-9 shrink-0 text-[10px] font-bold text-brand-700">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function Chips({ items, strong }: { items: string[]; strong?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((k) => (
        <span
          key={k}
          className={`max-w-full rounded-md border px-1.5 py-0.5 [overflow-wrap:anywhere] ${
            strong ? "border-brand-200 bg-brand-50 font-semibold text-brand-900" : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          {k}
        </span>
      ))}
    </div>
  );
}

/**
 * 지도에서 토픽을 골랐을 때 「외울 것」 — 정의 · 특징 · 키워드 · 표 항목 이름
 * (2026-11-29 "토픽지도에서 답안틀보다 정의나 암기해야하는 키워드 나오는 게 어때?").
 *
 * 글자는 전부 교재 서브노트(교재 밖 토픽은 해설집·모범답안에서 옮긴 정리 / 기필반 카드) 그대로다 — 지어 넣지 않는다.
 */
export default function MemoBox({ topic, memo, keys }: { topic: MapTopic; memo?: ExamMemo; keys?: string[] }) {
  const s = topic.sub;
  if (!s) {
    if (!memo && !keys?.length)
      return topic.exam ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          정의를 옮겨 올 해설집·모범답안이 아직 없는 토픽이에요. 아래 단추에서 출제 문항을 볼 수 있습니다.
        </p>
      ) : null;
    return (
      <div className="mt-3 space-y-2 rounded-xl border border-brand-200 bg-brand-50/40 p-3 text-[12px] leading-relaxed text-slate-800">
        <p className="text-[10px] font-bold text-slate-500">✍️ 외울 것 {memo && <span className="font-normal text-slate-400">· {memo.from}에서 옮김</span>}</p>
        {memo?.l && (
          <Row label="리드문">
            <p>{plain(memo.l)}</p>
          </Row>
        )}
        {memo && (
          <Row label="정의">
            <p>{plain(memo.d)}</p>
          </Row>
        )}
        {memo &&
          (memo.f?.length ? (
            <Row label="특징">
              <Chips items={memo.f.map(plain)} />
            </Row>
          ) : (
            <Row label="특징">
              <p className="text-slate-400">{memo.from}에 따로 적혀 있지 않음</p>
            </Row>
          ))}
        {!!keys?.length && (
          <Row label="키워드">
            <Chips items={keys} strong />
          </Row>
        )}
      </div>
    );
  }

  const pair = s.defPair?.length ? s.defPair : undefined;
  const keywords = (s.keywords ?? []).map(plain).filter((k) => k.length <= 40);
  const longKeys = (s.keywords ?? []).map(plain).filter((k) => k.length > 40);
  // 표 캡션 › 이름 칸 — 지도 갈래와 같은 자료(교재 표). 「키워드」 가지는 위에 따로 보이므로 뺀다
  const branches = innerOf(s.title)
    .filter((b) => b.kids.length && b.name !== "키워드")
    .slice(0, 5);
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-brand-200 bg-brand-50/40 p-3 text-[12px] leading-relaxed text-slate-800">
      <p className="text-[10px] font-bold text-slate-500">✍️ 외울 것 <span className="font-normal text-slate-400">· 교재 그대로</span></p>
      <Row label="정의">
        {pair ? (
          <ul className="space-y-1">
            {pair.map((p) => (
              <li key={p.name}>
                <b className="text-slate-900">{p.name}</b> — {plain(p.def)}
              </li>
            ))}
          </ul>
        ) : (
          <p>{plain(s.defShort || s.definition)}</p>
        )}
        {!!s.subDefs?.length && (
          <ul className="mt-1 space-y-1 border-l-2 border-brand-200 pl-2">
            {s.subDefs.map((p) => (
              <li key={p.name}>
                <b className="text-slate-900">{p.name}</b> — {plain(p.def)}
              </li>
            ))}
          </ul>
        )}
      </Row>
      {!!s.features?.length && (
        <Row label="특징">
          <Chips items={s.features.map(plain)} />
        </Row>
      )}
      {(keywords.length > 0 || longKeys.length > 0) && (
        <Row label="키워드">
          {keywords.length > 0 && <Chips items={keywords} strong />}
          {longKeys.map((k) => (
            <p key={k} className="mt-1 font-semibold text-brand-900">
              {k}
            </p>
          ))}
        </Row>
      )}
      {branches.map((b) => (
        <Row key={b.name} label="표">
          <p className="text-[11px] font-semibold text-slate-500">{b.name}</p>
          <Chips items={b.kids.flatMap((k) => [k.name, ...k.kids.map((x) => x.name)]).slice(0, 12)} />
        </Row>
      ))}
    </div>
  );
}
