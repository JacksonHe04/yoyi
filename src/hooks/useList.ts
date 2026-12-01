import { useMemo, useState } from "react";

export interface SortOption<T> {
  id: string;
  label: string;
  cmp: (a: T, b: T) => number;
}

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterGroup<T> {
  id: string;
  label: string;
  options: FilterOption[];
  test: (item: T, values: string[]) => boolean;
}

export interface ListConfig<T> {
  /** 搜索用的可搜文本 */
  searchOf: (item: T) => string;
  sorts: SortOption<T>[];
  filters?: FilterGroup<T>[];
  searchPlaceholder?: string;
}

export interface ActiveTag {
  groupId: string;
  value: string;
  label: string;
}

export interface ListState<T> {
  view: T[];
  total: number;
  query: string;
  setQuery: (v: string) => void;
  sortId: string;
  setSortId: (v: string) => void;
  active: Record<string, string[]>;
  activeTags: ActiveTag[];
  toggle: (groupId: string, value: string) => void;
  clearTag: (groupId: string, value: string) => void;
  clear: () => void;
  isFiltered: boolean;
  config: ListConfig<T>;
}

/**
 * 列表的搜索 / 排序 / 筛选。所有列表页共用，控件是组件 ListControls。
 * 约定：搜索是 AND，同一组筛选内多选是 OR，跨组是 AND。
 */
export function useList<T>(items: T[], config: ListConfig<T>): ListState<T> {
  const [query, setQuery] = useState("");
  const [sortId, setSortId] = useState(config.sorts[0]?.id ?? "");
  const [active, setActive] = useState<Record<string, string[]>>({});

  const view = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = items;

    if (q) {
      out = out.filter((item) => config.searchOf(item).toLowerCase().includes(q));
    }
    for (const g of config.filters ?? []) {
      const picked = active[g.id] ?? [];
      if (picked.length) out = out.filter((i) => g.test(i, picked));
    }

    const sort = config.sorts.find((s) => s.id === sortId) ?? config.sorts[0];
    return sort ? [...out].sort(sort.cmp) : out;
  }, [items, config, query, sortId, active]);

  /** 已选的筛选项，拍平成一排可移除的标签 */
  const activeTags = useMemo<ActiveTag[]>(() => {
    const tags: ActiveTag[] = [];
    for (const g of config.filters ?? []) {
      for (const v of active[g.id] ?? []) {
        const opt = g.options.find((o) => o.value === v);
        tags.push({ groupId: g.id, value: v, label: opt?.label ?? v });
      }
    }
    return tags;
  }, [config.filters, active]);

  const toggle = (groupId: string, value: string) =>
    setActive((prev) => {
      const cur = prev[groupId] ?? [];
      const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
      return { ...prev, [groupId]: next };
    });

  const clearTag = (groupId: string, value: string) =>
    setActive((prev) => ({
      ...prev,
      [groupId]: (prev[groupId] ?? []).filter((v) => v !== value),
    }));

  const clear = () => {
    setQuery("");
    setActive({});
  };

  const isFiltered =
    query.trim().length > 0 || Object.values(active).some((v) => v.length > 0);

  return {
    view,
    total: items.length,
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
  };
}
