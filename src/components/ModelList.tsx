import { getTeam } from "../data";
import { WEIGHTS_META, type Availability, type Model } from "../types";
import { RankBadge, avgRankOf, buildRankTable, WeightsBadge } from "./atoms";
import ListControls from "./ListControls";
import type { ReactNode } from "react";
import { useList } from "../hooks/useList";
import { href } from "../router";

/** 权重四态的固定顺序：开源 → 闭源 → 部分开源 → 待确认 */
const WEIGHTS_ORDER: Availability["weights"][] = ["open", "closed", "partial", "unknown"];

/**
 * 模型列表。六个方向共用一个列表——方向由模型页的页签决定，
 * 所以这里只处理「给一批模型」这一件事，不再自带分类筛选。
 */
export default function ModelList({ items, controlsHeader }: { items: Model[]; controlsHeader?: ReactNode }) {
  const weightCount = (w: Availability["weights"]) =>
    items.filter((m) => (m.availability?.weights ?? "unknown") === w).length;

  const rankTable = buildRankTable(items);

  const list = useList(items, {
    searchOf: (m) => `${m.name} ${m.org} ${m.headline} ${m.verdict}`,
    searchPlaceholder: "搜索模型名、机构、指标",
    sorts: [
      {
        id: "rank",
        label: "按位次",
        cmp: (a, b) =>
          (avgRankOf(a.benchmarks)?.avgPct ?? Infinity) -
          (avgRankOf(b.benchmarks)?.avgPct ?? Infinity),
      },
      { id: "date", label: "按日期", cmp: (a, b) => (a.date < b.date ? 1 : -1) },
    ],
    filters: [
      {
        id: "evidence",
        label: "证据",
        options: [
          { value: "①", label: "① 第三方榜" },
          { value: "②", label: "② 厂商自评" },
          { value: "③", label: "③ 无量化" },
        ],
        test: (m, vals) => m.evidence.some((e) => vals.includes(e)),
      },
      {
        id: "weights",
        label: "权重",
        // 标签直接取 WEIGHTS_META，保证徽章与筛选器同一套措辞
        options: WEIGHTS_ORDER.map((w) => ({
          value: w,
          label: `${WEIGHTS_META[w].label} ${weightCount(w)}`,
        })).filter((o) => weightCount(o.value as Availability["weights"]) > 0),
        test: (m, vals) => vals.includes(m.availability?.weights ?? "unknown"),
      },
      {
        id: "arch",
        label: "架构",
        options: (() => {
          const cnt = new Map<string, number>();
          for (const m of items) for (const a of m.arch ?? []) cnt.set(a, (cnt.get(a) ?? 0) + 1);
          return [...cnt.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([a, n]) => ({ value: a, label: `${a} ${n}` }));
        })(),
        test: (m: Model, vals: string[]) => (m.arch ?? []).some((a) => vals.includes(a)),
      },
    ],
  });

  return (
    <>
      <ListControls state={list} header={controlsHeader} />
      {/* 旧样式里「最后一行不留底边」用的是后代选择器，而 .entry 就是 li 本身，
          那条规则从来没生效过——所以每行都有底边，保持原样 */}
      <ol className="mt-10 mb-0 p-0 list-none border-t border-rule">
        {list.view.map((m) => (
          <li key={m.id} className="border-b border-line">
            <a
              className="w-full grid grid-cols-[minmax(150px,240px)_minmax(0,1fr)_auto] [align-items:start] gap-[18px] pt-5 pr-0 pb-5 pl-[10px] border-0 bg-transparent [font:inherit] text-left cursor-pointer transition-[background-color,box-shadow] duration-200 ease-paper hover:bg-wash hover:shadow-[inset_2px_0_0_var(--color-seal)] max-[760px]:grid-cols-[minmax(0,1fr)_auto] max-[760px]:[grid-template-areas:'title_sig'_'head_head'] max-[760px]:gap-[8px_14px]"
              href={href({ name: "model", id: m.id })}
            >
              <span className="flex flex-col gap-[3px] min-w-0 max-[760px]:[grid-area:title]">
                <span className="font-serif text-[17px] font-semibold tracking-normal">
                  {m.name}
                  {m.kind === "edit" && (
                    <span className="ml-[7px] px-1 border border-line rounded-badge text-ink-3 font-sans text-[11.5px] font-normal">
                      编辑
                    </span>
                  )}
                  {m.baseline && (
                    <span className="ml-[7px] px-1 border border-line rounded-badge text-ink-3 font-sans text-[11.5px] font-normal">
                      基线
                    </span>
                  )}
                </span>
                <span className="flex flex-wrap items-baseline gap-x-[10px] gap-y-[2px] text-ink-3 text-[12.5px]">
                  {getTeam(m.teamId)?.name ?? m.org}
                  <span className="tabular-nums text-ink-3 text-[12px]">{m.date}</span>
                  <WeightsBadge a={m.availability} />
                </span>
              </span>
              <span className="text-ink-2 text-[14px] leading-[1.6] pr-2 max-[760px]:[grid-area:head] max-[760px]:pr-0 max-[760px]:mt-[2px]">
                {m.headline}
              </span>
              <RankBadge benchmarks={m.benchmarks} ordinal={rankTable.get(m.id)} />
            </a>
          </li>
        ))}
        {list.view.length === 0 && (
          <li className="py-7 text-ink-3 text-[13.5px] list-none">
            这个条件下还没有入档的模型。换个词，或清除筛选。
          </li>
        )}
      </ol>
    </>
  );
}
