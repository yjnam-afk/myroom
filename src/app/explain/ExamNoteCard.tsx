import type { ExamNote } from "@/data/examNotes";
import type { ReactNode } from "react";
import { DefTable, Features } from "@/components/answerTemplateParts";

/** 「A: 정의 / B: 정의」 꼴이면 [이름, 정의] 쌍으로 — 아니면 undefined */
function pairDefs(s?: string): [string, string][] | undefined {
  if (!s || !s.includes(" / ")) return undefined;
  const parts = s.split(" / ").map((p) => p.match(/^([^:：]{1,40})[:：]\s*(.+)$/));
  if (parts.length < 2 || parts.some((m) => !m)) return undefined;
  return parts.map((m) => [m![1].trim(), m![2].trim()]);
}

/**
 * 교재 밖 토픽의 「해설집에서 옮긴 정리」 — 정의·키워드·표를 해설에 적힌 대로 보인다(data/examNotes).
 * 스캔을 읽어 옮긴 것이라 아래 해설집 원본이 기준이다.
 */
export function ExamNoteCard({ title, note, withDef = true }: { title: string; note: ExamNote; withDef?: boolean }) {
  const pros = Object.entries(note.pros ?? {}).filter(([, v]) => v?.length);
  // Claude 가 쓴 일반 정의(genNotes) — 통째로(claude) 또는 해설 정리에 비어 있던 칸만(genFields)
  const ai = !!note.source.claude;
  const gen = (f: string) => ai || !!note.genFields?.includes(f);
  const tag = <span className="ml-1 rounded bg-violet-100 px-1 text-[10px] font-semibold text-violet-700">Claude 작성</span>;
  return (
    <section className="mb-6 rounded-2xl border-2 border-indigo-200 bg-white shadow-sm">
      <div className={`flex flex-wrap items-center gap-2 rounded-t-2xl px-5 py-3 ${ai ? "bg-violet-50" : "bg-indigo-50"}`}>
        <h2 className={`text-sm font-bold ${ai ? "text-violet-900" : "text-indigo-900"}`}>
          {ai ? "🤖 Claude 가 쓴 일반 정의" : note.source.hand ? "✍️ 모범답안에서 옮긴 정리" : "📘 해설집에서 옮긴 정리"} — {title.replace(/\s*\([^)]*\)/g, "")}
        </h2>
        <span className={`rounded-full bg-white px-2 py-0.5 text-[11px] ${ai ? "text-violet-700" : "text-indigo-700"}`}>
          {ai ? "교재·해설·모범답안에 정의가 없는 토픽" : "교재에 쪽이 없는 토픽"}
        </span>
      </div>
      <div className="space-y-4 break-keep px-5 py-4">
        {/* 리드문·정의·특징은 교재 토픽 답안지와 같은 꼴(「1. 리드문, 이름의 정의」 + 2열 표 — 지침 V37)로 그린다.
            해설에 없는 칸은 비워 두지 않고 적혀 있지 않다고 쓴다(2026-12-05 "인공지능 가드레일 리드문, 정의, 특징 왜 없지?" · "정의 특징 방식이 왜 달라") */}
        {withDef && (() => {
          const name = title.replace(/\s*\([^)]*\)/g, "");
          const none = note.source.hand ? "답안에 따로 적혀 있지 않음" : "해설에 따로 적혀 있지 않음";
          return (
            <div className="text-slate-800">
              <p className="text-[13px] font-bold leading-relaxed">
                1. {note.lead ? `${note.lead}, ${name}` : name}의 정의
                {!ai && (gen("lead") || gen("defShort") || gen("definition")) && tag}
              </p>
              <div className="mt-1 pl-4">
                <DefTable
                  rows={[
                    // 두 개념 토픽은 줄인 정의가 「A: … / B: …」 꼴 — 개념마다 한 줄로(교재 토픽의 개념별 정의처럼)
                    ...(!note.offTopic && pairDefs(note.defShort)
                      ? pairDefs(note.defShort)!.map(([n, d]): [ReactNode, ReactNode] => [n, d])
                      : []),
                    ...(!note.offTopic && pairDefs(note.defShort) ? [] : [[
                      "정의",
                      note.offTopic ? (
                        <span className="text-slate-400">({note.source.hand ? "답안" : "해설"}에는 {note.offTopic}만 있고, 이 토픽 자체의 정의는 없음)</span>
                      ) : (
                        note.defShort || note.definition || <span className="text-slate-400">({none})</span>
                      ),
                    ] as [ReactNode, ReactNode]]),
                    [ai || !gen("features") ? "특징" : <>특징{tag}</>, <Features key="f" f={note.features} empty={none} />],
                  ]}
                />
              </div>
              {/* 줄인 정의를 썼으면 해설 원문도 바로 아래에 — 줄이면서 뜻이 어긋났는지 견줄 수 있게 */}
              {note.definition && !gen("definition") && (note.defShort || note.offTopic) && (
                <p className="mt-1.5 pl-4 text-[12px] leading-5 text-slate-500">
                  <span className="mr-1 font-semibold">{note.source.hand ? "답안" : "해설"} 원문</span>
                  {note.definition}
                </p>
              )}
            </div>
          );
        })()}
        {!!note.keywords?.length && (
          <div className="flex flex-wrap gap-1.5">
            {note.keywords.map((k) => (
              <span key={k} className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[13px] font-semibold text-rose-800">
                {k}
              </span>
            ))}
          </div>
        )}
        {(note.tables ?? []).map((t, i) => (
          <div key={i}>
            <p className="mb-1 text-[14px] font-bold text-slate-900">{t.caption}</p>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-[13.5px] leading-6 sm:min-w-[420px]">
                {/* 해설 표에 머리글 줄이 없으면(전부 빈 칸) 머리 줄을 그리지 않는다 */}
                {t.headers.some(Boolean) && (
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      {t.headers.map((h, k) => (
                        <th key={k} className="border-b border-slate-200 px-2.5 py-1.5 font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody>
                  {t.rows.map((r, k) => (
                    <tr key={k} className="border-t border-slate-100 align-top">
                      {r.map((c, m) => (
                        <td key={m} className={`whitespace-pre-line break-words px-2 py-1.5 sm:px-2.5 ${m === 0 ? "font-semibold text-slate-900" : "text-slate-700"}`}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {pros.map(([k, v]) => (
          <p key={k} className="text-[14px] leading-6 text-slate-700">
            <span className="mr-1.5 text-[12px] font-bold text-slate-500">{k}</span>
            {v.join(" · ")}
          </p>
        ))}
        {!!note.uses?.length && (
          <p className="text-[14px] leading-6 text-slate-700">
            <span className="mr-1.5 text-[12px] font-bold text-slate-500">적용·활용</span>
            {note.uses.join(" · ")}
          </p>
        )}
        {!!note.figures?.length && (
          <p className="text-[13px] leading-6 text-slate-500">
            <span className="mr-1.5 font-bold">그림</span>
            {note.figures.join(" / ")} — 그림은 아래 원본에서 봅니다.
          </p>
        )}
        <p className="border-t border-slate-100 pt-2 text-[12px] leading-5 text-slate-400">
          {ai ? (
            <>
              교재·해설집·모범답안 어디에도 이 토픽의 정의가 없어 Claude 가 일반적으로 쓰이는 정의를 정리한 것입니다 — 원문이 아니니 해설·교재를 구하면 그쪽이 기준입니다.
              아래 출제 문제와 견주어 보세요.
            </>
          ) : (
            <>
          출처 — {note.source.exam}
          <br />
          {note.source.hand ? "답안 문제" : "해설 문제"}: {note.source.question}
          <br />
          {note.genFields?.length ? "「Claude 작성」 표시 칸은 해설·답안에 없어 Claude 가 일반 정의로 채운 것입니다. " : ""}
          {note.source.hand
            ? "채점받은 손글씨 답안을 읽어 옮긴 것입니다 — 수험생이 쓴 답이라 틀린 내용이 있을 수 있고, 안 읽히는 줄은 뺐습니다. 아래 「✍️ 모범답안」 원본이 기준입니다."
            : "스캔을 읽어 옮긴 것이라 오탈자가 있을 수 있습니다. 아래 「📘 해설집」 원본이 기준입니다."}
            </>
          )}
        </p>
      </div>
    </section>
  );
}
