import { EVAL_SETS, MODELS, TEAMS, footprintOfTeam, getTeam, modelsOfTeam, projectCountOfTeam } from "../data";
import { Links } from "../components/atoms";
import NotFound from "../components/NotFound";
import ListControls from "../components/ListControls";
import { useList } from "../hooks/useList";
import { href } from "../router";
import type { TeamKind } from "../types";
import { TeamsHeader } from "./pageHeaders";
import { DETAIL_ARTICLE_SINGLE, DETAIL_META, DETAIL_HEAD, DETAIL_HEAD_MAIN, DETAIL_ORG, DETAIL_VERDICT, SECT, SECT_H2, SECT_P } from "./detailLayout";

const KINDS: TeamKind[] = ["大厂", "创业", "高校"];
const REGIONS = ["国内", "国外"] as const;

export function Teams() {
  const list = useList(TEAMS, {
    searchOf: (t) => `${t.name} ${t.nameEn} ${t.note} ${t.focus.join(" ")}`,
    searchPlaceholder: "搜索团队、方向",
    sorts: [
      {
        id: "models",
        label: "按项目数",
        cmp: (a, b) =>
          Number(!!a.aggregate) - Number(!!b.aggregate) ||
          projectCountOfTeam(b.id) - projectCountOfTeam(a.id),
      },
      {
        id: "name",
        label: "按名称",
        cmp: (a, b) =>
          Number(!!a.aggregate) - Number(!!b.aggregate) ||
          a.name.localeCompare(b.name, "zh"),
      },
    ],
    filters: [
      {
        id: "region",
        label: "地区",
        options: REGIONS.map((r) => ({
          value: r,
          label: `${r} ${TEAMS.filter((t) => t.region === r).length}`,
        })),
        test: (t, vals) => vals.includes(t.region),
      },
      {
        id: "kind",
        label: "类型",
        options: KINDS.map((k) => ({ value: k, label: k })),
        test: (t, vals) => vals.includes(t.kind),
      },
    ],
  });

  return (
    <>
      <div className="xl:hidden mb-6">
        <TeamsHeader />
      </div>

      <ListControls state={list} />

      <ul className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3 m-0 p-0 list-none">
        {list.view.map((t) => {
          const fp = footprintOfTeam(t.id);
          return (
            <li key={t.id}>
              <a
                className="flex flex-col gap-[10px] h-full p-4 border border-line transition-[background-color,box-shadow,border-color] duration-200 ease-paper hover:bg-wash hover:shadow-[inset_2px_0_0_var(--color-seal)] hover:border-rule"
                href={href({ name: "team", id: t.id })}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-serif text-[17px] font-semibold leading-[1.35]">{t.name}</span>
                  <span className="flex-none text-ink-2 text-[12.5px] tabular-nums" title={`${fp.models} 个模型${fp.evals ? ` · ${fp.evals} 套评测集` : ""}`}>{fp.total}</span>
                </span>
                <span className="text-ink-3 text-[12px]">
                  {t.region} · {t.kind}
                </span>
                <span className="text-ink-2 text-[12.5px] leading-[1.6]">{t.focus.join("、")}</span>
              </a>
            </li>
          );
        })}
        {list.view.length === 0 && <li className="col-span-full py-7 text-ink-3 text-[13.5px] list-none">没有符合条件的团队。</li>}
      </ul>
    </>
  );
}

export function TeamPage({ id }: { id: string }) {
  const t = getTeam(id);
  if (!t) return <NotFound />;
  const items = modelsOfTeam(t.id);
  const inCatalog = modelsOfTeam(t.id);

  return (
    <article className={DETAIL_ARTICLE_SINGLE}>
      <p className={DETAIL_META}>
        <span>
          {items.length > 0 && `${items.length} 个评估条目`}
          {items.length > 0 && inCatalog.length > 0 && " · "}
          {inCatalog.length > 0 && `${inCatalog.length} 个目录条目`}
          {items.length === 0 && inCatalog.length === 0 && "暂无条目"}
        </span>
      </p>

      <header className={DETAIL_HEAD}>
        <div className={DETAIL_HEAD_MAIN}>
          <h1 className="text-[30px]">{t.name}</h1>
          <p className={DETAIL_ORG}>
            {t.nameEn}
            <span className="tabular-nums text-ink-3 text-[12px]">{t.kind}</span>
          </p>
        </div>
        
      </header>

      <p className={DETAIL_VERDICT}>{t.note}</p>

      <section className={SECT}>
        <h2 className={SECT_H2}>方向</h2>
        <p className={SECT_P}>{t.focus.join("、")}</p>
      </section>

      <section className={SECT}>
        <h2 className={SECT_H2}>官方链接</h2>
        {t.links.length > 0 ? (
          <Links links={t.links} />
        ) : (
          <p className="text-ink-3">{t.noSiteNote ?? "暂未找到可核实的官方站点。"}</p>
        )}
      </section>

      {EVAL_SETS.filter((e) => e.teamId === t.id).length > 0 && (
        <section className={SECT}>
          <h2 className={SECT_H2}>维护的评测集</h2>
          <ul className="m-0 p-0 list-none [&>li+li]:border-t [&>li+li]:border-line">
            {EVAL_SETS.filter((e) => e.teamId === t.id).map((e) => (
              <li key={e.id}>
                <a
                  className="flex items-baseline flex-wrap gap-x-3 gap-y-1 py-[11px] text-ink text-[14px] transition-colors duration-200 ease-paper hover:text-seal"
                  href={href({ name: "eval", id: e.id })}
                >
                  {e.name}
                  <span className="text-ink-3 text-[12.5px]">{e.metric}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={SECT}>
        <h2 className={SECT_H2}>在跟的模型</h2>
        {items.length === 0 ? (
          <p className="text-ink-3">这期没有录入它的模型。</p>
        ) : (
          <ul className="m-0 p-0 list-none [&>li+li]:border-t [&>li+li]:border-line">
            {items.map((m) => (
              <li key={m.id}>
                <a
                  className="flex items-baseline flex-wrap gap-x-3 gap-y-1 py-[11px] text-ink text-[14px] transition-colors duration-200 ease-paper hover:text-seal"
                  href={href({ name: "model", id: m.id })}
                >
                  {m.name}
                  <span className="text-ink-3 text-[12.5px]">{m.headline}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
