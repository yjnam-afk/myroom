import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { FRAME_BY_CODE, PARA_BY_NAME, TOPIC_FRAMES, type TopicFrame } from "@/data/answerFrames";
import { DOMAIN_LABEL } from "@/lib/domains";
import { explainHref } from "@/lib/links";

/**
 * 🧩 돌려막기 묶음 — 개념도와 3단락을 같이 쓸 수 있는 토픽들을 한 화면에 모은다.
 * 2026-12-26 "토픽마다 개념도랑 3단락 같이 쓸 수 있는것들이 분명있을법한데".
 * 자료는 답안 틀(topicFrames.json)뿐이다 — 새로 지어 넣은 것이 없다.
 *  - 같이 쓰는 묶음(먼저 보인다): 과목 안에서 개념도 그룹과 3단락 유형이 둘 다 같은 토픽 — 그림 배치와 3단락 꼴을 통째로 같이 쓴다.
 *  - 주제 계열 묶음(family, 접어 둠): 같은 개념도 그룹 + 같은 표 구조 + 같은 주제 계열. 166개 중 3단락 유형까지 같은 것은 1개뿐이라 따로 둔다.
 */
const COURSES = ["CA", "OS", "SE", "PM", "AI", "ST", "NW", "AL", "DS", "DB", "MG", "SC", "DX"];
const bare = (t: string) => t.replace(/\s*[(（][^)）]*[)）]\s*$/, "");

type Row = { title: string; f: TopicFrame };

function Members({ rows, showFamily }: { rows: Row[]; showFamily?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-[12px] leading-relaxed">
        <thead>
          <tr className="border-b border-slate-200 text-left text-[11px] text-slate-400">
            <th className="w-[24%] py-1 pr-2 font-medium">토픽</th>
            <th className="w-[40%] py-1 pr-2 font-medium">개념도에서 갈아끼울 것</th>
            <th className="py-1 font-medium">3단락 · 대상</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ title, f }) => (
            <tr key={title} className="border-b border-slate-100 align-top last:border-0">
              <td className="py-1.5 pr-2">
                <Link href={explainHref(title)} className="font-semibold text-brand-700 hover:underline">
                  {bare(title)}
                </Link>
                {showFamily && f.family && <span className="mt-0.5 block text-[10px] text-slate-400">🔁 {f.family}</span>}
              </td>
              <td className="py-1.5 pr-2 text-slate-700">{f.slot || "—"}</td>
              <td className="py-1.5 text-slate-700">
                <span className="mr-1 rounded border border-slate-200 bg-slate-50 px-1 text-[10px] text-slate-500">{f.type}</span>
                {f.target || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Card({ name, rows, loose }: { name: string; rows: Row[]; loose?: boolean }) {
  const groups = [...new Set(rows.map((r) => r.f.group))];
  const types = [...new Set(rows.map((r) => r.f.type))];
  const g = FRAME_BY_CODE[groups[0]];
  const p = types.length === 1 ? PARA_BY_NAME[types[0]] : undefined;
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 px-3 py-2">
        <p className="text-[13px] font-bold text-slate-900">
          {loose ? "🧩" : "🔁"} {name}
        </p>
        <span className="text-[11px] text-slate-400">{rows.length}개 토픽</span>
        {groups.map((c) => (
          <span key={c} className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${FRAME_BY_CODE[c].cls}`}>
            {c} {FRAME_BY_CODE[c].name}
          </span>
        ))}
        {types.map((t) => (
          <span key={t} className="rounded-full border border-slate-300 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
            3단락 · {t}
          </span>
        ))}
      </div>
      <div className="space-y-1 px-3 py-2 text-[12px] leading-relaxed text-slate-700">
        <p>
          <span className="text-slate-400">같이 쓰는 개념도 </span>
          <b>{g.template}</b> — {g.fixed}
        </p>
        {p ? (
          <p>
            <span className="text-slate-400">같이 쓰는 3단락 </span>
            <b>{p.title}</b> — {p.form}
          </p>
        ) : (
          <p className="text-slate-500">
            <span className="text-slate-400">3단락 </span>
            토픽마다 유형이 다르다(아래 줄의 유형대로) — 개념도 틀만 같이 쓴다
          </p>
        )}
      </div>
      <div className="border-t border-slate-100 px-3 py-1.5">
        <Members rows={rows} showFamily={loose} />
      </div>
    </div>
  );
}

export default function FramesPage() {
  const all = Object.entries(TOPIC_FRAMES).map(([title, f]) => ({ title, f }));
  let bothSets = 0;
  let bothTopics = 0;
  let famCount = 0;
  const sections = COURSES.map((code) => {
    const rows = all.filter((r) => r.f.course === code);
    // 개념도 그룹과 3단락 유형이 둘 다 같은 토픽 — 그림 배치와 3단락 꼴을 통째로 같이 쓴다
    const both = new Map<string, Row[]>();
    for (const r of rows) {
      const k = `${r.f.group}|${r.f.type}`;
      both.set(k, [...(both.get(k) ?? []), r]);
    }
    const bothSetsOf = [...both.entries()]
      .filter(([, v]) => v.length > 1)
      .map(([k, v]) => [k, [...v].sort((a, b) => (a.f.family || "힣").localeCompare(b.f.family || "힣", "ko"))] as [string, Row[]])
      .sort((a, b) => b[1].length - a[1].length);
    bothSets += bothSetsOf.length;
    bothTopics += bothSetsOf.reduce((n, [, v]) => n + v.length, 0);
    // 주제 계열 묶음 — 개념도 틀·표 구조가 같다(3단락 유형은 토픽마다 다를 수 있다)
    const fams = new Map<string, Row[]>();
    for (const r of rows) if (r.f.family) fams.set(r.f.family, [...(fams.get(r.f.family) ?? []), r]);
    const families = [...fams.entries()].filter(([, v]) => v.length > 1).sort((a, b) => b[1].length - a[1].length);
    famCount += families.length;
    return { code, total: rows.length, bothSetsOf, families };
  });
  return (
    <div>
      <PageHeader
        title="🧩 돌려막기 묶음"
        desc="개념도와 3단락을 같이 쓸 수 있는 토픽 — 틀은 하나만 외우고 이름·항목만 갈아끼운다"
        up={[{ href: "/map", label: "🗺️ 토픽 지도" }]}
      />
      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] leading-relaxed text-slate-700">
        <p>
          <b>🧩 개념도 + 3단락을 같이 쓰는 묶음 {bothSets}개</b>(토픽 {bothTopics}개) — 과목 안에서 개념도 틀과 3단락 유형이 <b>둘 다 같은</b>{" "}
          토픽들이다. 그림 배치와 3단락 꼴을 그대로 두고 표의 「갈아끼울 것」과 「대상」만 바꾼다.
        </p>
        <p className="mt-1">
          <b>🔁 주제 계열 묶음 {famCount}개</b> — 주제까지 같은 계열이라 개념도·표 구조를 거의 그대로 쓴다(3단락 유형은 토픽마다 다를 수 있어 접어
          두었다). 위 표의 토픽 이름 아래 작은 글씨가 이 계열 이름이다.
        </p>
        <p className="mt-1 text-slate-500">
          틀만 재사용한다. 논점·사례·수치는 토픽마다 새로 채우고, 같은 시험에서 같은 틀로 두 문제를 쓰면 3단락 형태를 바꾼다.
        </p>
      </div>
      {sections.map((s) => (
        <section key={s.code} className="mb-8" data-jump={DOMAIN_LABEL[s.code] ?? s.code}>
          <h2 className="mb-2 text-base font-bold text-slate-900">
            {DOMAIN_LABEL[s.code] ?? s.code}{" "}
            <span className="text-[12px] font-normal text-slate-400">
              토픽 {s.total} · 같이 쓰는 묶음 {s.bothSetsOf.length} · 주제 계열 {s.families.length}
            </span>
          </h2>
          <div className="grid grid-cols-1 gap-3">
            {s.bothSetsOf.map(([k, rows]) => {
              const [c, t] = k.split("|");
              return <Card key={k} name={`${FRAME_BY_CODE[c].name} + ${t}`} rows={rows} loose />;
            })}
          </div>
          {s.families.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-[12px] font-semibold text-slate-600">
                🔁 주제 계열 묶음 {s.families.length}개 펼치기(개념도·표 구조를 같이 쓴다)
              </summary>
              <div className="mt-2 grid grid-cols-1 gap-3">
                {s.families.map(([name, rows]) => (
                  <Card key={name} name={name} rows={rows} />
                ))}
              </div>
            </details>
          )}
        </section>
      ))}
    </div>
  );
}
