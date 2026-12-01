import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

/**
 * 全站统一的「返回」。
 *
 * 返回是**位置**上的动作，不是页面的一部分：它永远在顶栏最左侧、面包屑左边，
 * 也永远长成同一个方框图标。页面只注册「退到哪」，不自己画按钮——
 * 否则每个页面各写一版，位置和样式就会一点点漂开。
 *
 * 注册用 `useBack()`，传 null 表示这一页没有上一级（顶栏就不画）。
 */

export interface BackTarget {
  href: string;
  /** 无障碍名与悬停提示，例如「返回数据集列表」 */
  label: string;
}

interface BackCtxValue {
  target: BackTarget | null;
  set: (t: BackTarget | null) => void;
}

const Ctx = createContext<BackCtxValue>({ target: null, set: () => {} });

export function BackProvider({ children }: { children: ReactNode }) {
  const [target, set] = useState<BackTarget | null>(null);
  return <Ctx.Provider value={{ target, set }}>{children}</Ctx.Provider>;
}

export function useBackTarget() {
  return useContext(Ctx).target;
}

/** 页面注册自己的返回目标；`href` 传 null 表示没有返回。 */
export function useBack(href: string | null, label = "返回") {
  const { set } = useContext(Ctx);
  const key = href ? JSON.stringify({ href, label }) : "";
  useEffect(() => {
    set(key ? (JSON.parse(key) as BackTarget) : null);
    return () => set(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

export default function BackButton({ href, label }: BackTarget) {
  return (
    <a
      className="inline-flex flex-none items-center justify-center w-[26px] h-[26px] border border-line rounded-badge text-ink-2 no-underline transition-colors duration-200 ease-paper hover:border-ink-3 hover:text-ink"
      href={href}
      title={label}
      aria-label={label}
    >
      <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
    </a>
  );
}
