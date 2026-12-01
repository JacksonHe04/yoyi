import { EVAL_SETS, getEvalSet, getTeam } from "../data";
import NotFound from "../components/NotFound";
import ListControls from "../components/ListControls";
import { useList } from "../hooks/useList";
import { href } from "../router";
import { EVAL_MODALITY_META, type EvalModality } from "../types";
import { EvalsHeader } from "./pageHeaders";
import { DETAIL_ARTICLE_SINGLE, DETAIL_META, DETAIL_HEAD, DETAIL_HEAD_MAIN, DETAIL_ORG, DETAIL_VERDICT, SECT, SECT_H2, SECT_P } from "./detailLayout";

const MODALITIES: EvalModality[] = ["video", "image", "interactive", "3d", "multi"];

export function Evals() {
  const list = useList(EVAL_SETS, {
    searchOf: (e) => `${e.name} ${e.maintainer} ${e.purpose} ${e.metric} ${(e.metrics ?? []).join(" ")}`,
    searchPlaceholder: "搜索基准、维护方、指标",
    sorts: [
      { id: "date", label: "按更新", cmp: (a, b) => (a.updated < b.updated ? 1 : -1) },
      { id: "name", label: "按名称", cmp: (a, b) => a.name.localeCompare(b.name, "en") },
    ],
    filters: [
      {
        id: "modality",
        label: "对象",
        options: MODALITIES.filter((m) => EVAL_SETS.some((e) => e.modality === m)).map((m) => ({
          value: m,
          label: `${EVAL_MODALITY_META[m]} ${EVAL_SETS.filter((e) => e.modality === m).length}`,
        })),
        test: (e, vals) => vals.includes(e.modality),
      },
    ],
  });

  return (
    <>
      <div className="xl:hidden mb-6">
        <EvalsHeader />
      </div>

      <ListControls state={list} />

      <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3 m-0 p-0 list-none">
        {list.view.map((e) => (
          <li key={e.id}>
            <a
              className="flex flex-col gap-[9px] h-full p-4 border border-line transition-[background-color,box-shadow,border-color] duration-200 ease-paper hover:bg-wash hover:shadow-[inset_2px_0_0_var(--color-seal)] hover:border-rule"
              href={href({ name: "eval", id: e.id })}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-serif text-[16.5px] font-semibold leading-[1.35]">{e.name}</span>
                <span className="flex-none text-ink-3 text-[12px]">{EVAL_MODALITY_META[e.modality]}</span>
              </span>
              <span className="text-ink-2 text-[12.5px] leading-[1.6]">{e.teamId ? getTeam(e.teamId)?.name ?? e.maintainer : e.maintainer}</span>
              <span className="mt-auto pt-2 border-t border-line text-ink-3 text-[12px] leading-[1.6]">{e.metric}</span>
              <span className="text-ink-3 text-[11.5px] tabular-nums">{e.size}</span>
            </a>
          </li>
        ))}
        {list.view.length === 0 && <li className="col-span-full py-7 text-ink-3 text-[13.5px] list-none">没有符合条件的评测集。</li>}
      </ul>
    </>
  );
}

export function EvalPage({ id }: { id: string }) {
  const e = getEvalSet(id);
  if (!e) return <NotFound />;

  return (
    <article className={DETAIL_ARTICLE_SINGLE}>
      <p className={DETAIL_META}>
        <span>更新 {e.updated}</span>
      </p>

      <header className={DETAIL_HEAD}>
        <div className={DETAIL_HEAD_MAIN}>
          <h1 className="text-[30px]">{e.name}</h1>
          <p className={DETAIL_ORG}>
            {e.teamId ? (
              <a
                className="text-ink-2 underline underline-offset-[3px] [text-decoration-color:var(--color-line)] transition-colors duration-200 ease-paper hover:text-seal"
                href={href({ name: "team", id: e.teamId })}
              >
                {getTeam(e.teamId)?.name ?? e.maintainer}
              </a>
            ) : (
              e.maintainer
            )}
            <span className="tabular-nums text-ink-3 text-[12px]">{EVAL_MODALITY_META[e.modality]}</span>
          </p>
        </div>
      </header>

      <p className={DETAIL_VERDICT}>{e.purpose}</p>

      <section className={SECT}>
        <h2 className={SECT_H2}>规格</h2>
        <dl className="m-0 border-t border-line">
          <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
            <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">规模</dt>
            <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">{e.size}</dd>
          </div>
          <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
            <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">指标</dt>
            <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">{e.metric}</dd>
          </div>
          {e.metrics && e.metrics.length > 0 && (
            <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
              <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">分项</dt>
              <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">{e.metrics.join(" / ")}</dd>
            </div>
          )}
          <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
            <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">基线</dt>
            <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">{e.baseline}</dd>
          </div>
          <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
            <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">更新</dt>
            <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">{e.updated}</dd>
          </div>
        </dl>
      </section>

      {e.note && (
        <section className={SECT}>
          <h2 className={SECT_H2}>使用注意</h2>
          <p className="m-0 max-w-[var(--container-measure)] text-ink text-[14px]">{e.note}</p>
        </section>
      )}

      <section className={SECT}>
        <h2 className={SECT_H2}>出处</h2>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2 m-0 max-w-[var(--container-measure)] text-ink-2 text-[14px]">
          {e.doc ? (
            <a
              className="text-ink underline underline-offset-[3px] [text-decoration-color:var(--color-rule)] hover:text-seal hover:[text-decoration-color:var(--color-seal)]"
              href={e.doc.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {e.doc.label}
            </a>
          ) : (
            <span className="text-ink-3 text-[13px]">链接待补</span>
          )}
        </p>
      </section>
    </article>
  );
}
