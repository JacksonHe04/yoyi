import { useState, type ReactNode } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { ListState } from "../hooks/useList";

/**
 * 列表顶部的搜索 / 排序 / 筛选，全部收在一行。
 * 第一次看到时只有「搜索 + 排序 + 筛选」三样；筛选项默认收在面板里，
 * 选了之后以标签形式回到这一行，可以单独叉掉。
 */

/** 控件统一的过渡：只有颜色与边框在动，200ms（§8.2） */
const EASE = "transition-[border-color,color,background-color] duration-200 ease-paper";

/** 基础态与选中态必须二选一：同时写两个 text-* 时谁赢由生成顺序决定 */
function chipClass(on: boolean) {
  return `border rounded-badge px-[9px] py-1 font-[inherit] leading-[1.75] text-[12.5px] cursor-pointer tabular-nums ${EASE} hover:border-rule hover:text-ink ${
    on ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-2"
  }`;
}

function segButtonClass(on: boolean) {
  return `border-0 px-[11px] py-[6px] font-[inherit] leading-[1.75] text-[12.5px] cursor-pointer transition-[color,background-color] duration-200 ease-paper ${
    on ? "bg-ink text-paper" : "bg-transparent text-ink-2"
  }`;
}

function filterClass(open: boolean, hasOn: boolean) {
  // 打开态压过「已有筛选」态：旧 CSS 里 .is-open 排在 .has-on 之后
  const state = open
    ? "bg-ink border-ink text-paper"
    : hasOn
      ? "bg-surface border-ink text-ink"
      : "bg-surface border-line text-ink-2";
  return `inline-flex items-center gap-[6px] px-3 py-[6px] border font-[inherit] leading-[1.75] text-[12.5px] cursor-pointer ${EASE} ${state}`;
}

export default function ListControls<T>({ state, header }: { state: ListState<T>; header?: ReactNode }) {
  const {
    view,
    total,
    query,
    setQuery,
    sortId,
    setSortId,
    active,
    activeTags,
    toggle,
    clearTag,
    clear,
    isFiltered,
    config,
  } = state;
  const [open, setOpen] = useState(false);
  const groups = config.filters ?? [];

  return (
    <div className="sticky top-[var(--spacing-topbar)] z-20 mb-0 py-3 border-b [border-bottom-color:var(--color-line)] bg-paper">
      {header}
      <div className="flex items-center flex-wrap gap-x-[10px] gap-y-2">
        <label className="group relative flex-[1_1_200px] min-w-[150px] max-w-[340px]">
          <span className="absolute w-px h-px -m-px p-0 border-0 [clip-path:inset(50%)] overflow-hidden whitespace-nowrap">
            搜索
          </span>
          <Search
            className="pointer-events-none absolute left-[9px] top-1/2 [transform:translateY(-50%)] size-[14px] shrink-0 stroke-[1.75] text-ink-3 group-focus-within:text-ink-2"
            aria-hidden
          />
          <input
            type="search"
            className="w-full py-[6px] pr-[9px] pl-7 border border-line bg-surface text-ink font-[inherit] leading-[1.75] text-[13.5px] placeholder:text-ink-3 focus:border-ink-3"
            value={query}
            placeholder={config.searchPlaceholder ?? "搜索"}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        {config.sorts.length > 1 && (
          <div
            className="inline-flex border border-line overflow-hidden bg-surface [&>button+button]:border-l [&>button+button]:border-line"
            role="group"
            aria-label="排序"
          >
            {config.sorts.map((s) => (
              <button
                key={s.id}
                type="button"
                className={segButtonClass(s.id === sortId)}
                aria-pressed={s.id === sortId}
                onClick={() => setSortId(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        {groups.length > 0 && (
          <button
            type="button"
            className={filterClass(open, activeTags.length > 0)}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <SlidersHorizontal className="size-[15px] shrink-0 stroke-[1.75]" aria-hidden />
            筛选
            {activeTags.length > 0 && <b className="font-semibold tabular-nums">{activeTags.length}</b>}
          </button>
        )}

        {activeTags.map((t) => (
          <span
            className="inline-flex items-center gap-1 pt-1 pr-1 pb-1 pl-[9px] border border-ink rounded-badge bg-surface text-ink text-[12.5px]"
            key={`${t.groupId}-${t.value}`}
          >
            {t.label}
            <button
              type="button"
              className="inline-flex items-center justify-center size-4 border-0 bg-transparent text-ink-3 font-[inherit] leading-[1.75] text-[14px] leading-none cursor-pointer hover:bg-line hover:text-ink"
              aria-label={`移除 ${t.label}`}
              onClick={() => clearTag(t.groupId, t.value)}
            >
              <X className="size-3 shrink-0 stroke-[1.75]" aria-hidden />
            </button>
          </span>
        ))}

        <span className="ml-auto text-ink-3 text-[12.5px] tabular-nums">
          {view.length === total ? `${total} 条` : `${view.length} / ${total}`}
        </span>
      </div>

      {open && groups.length > 0 && (
        <div className="flex flex-col gap-[10px] mt-3 pt-3 border-t border-line">
          {groups.map((g) => (
            <div className="flex items-baseline flex-wrap gap-x-3 gap-y-2" key={g.id}>
              <span className="flex-none min-w-[34px] text-ink-3 text-[12px] tracking-[0.04em]">
                {g.label}
              </span>
              <div className="flex flex-wrap gap-[6px]">
                {g.options.map((o) => {
                  const on = (active[g.id] ?? []).includes(o.value);
                  return (
                    <button
                      key={o.value}
                      type="button"
                      className={chipClass(on)}
                      aria-pressed={on}
                      onClick={() => toggle(g.id, o.value)}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {isFiltered && (
            <button
              type="button"
              className="self-start mt-[2px] border-0 bg-transparent p-0 text-seal font-[inherit] leading-[1.75] text-[12.5px] underline underline-offset-[3px] cursor-pointer"
              onClick={clear}
            >
              清除全部
            </button>
          )}
        </div>
      )}
    </div>
  );
}
