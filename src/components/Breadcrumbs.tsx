import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { href, useRoute, type Route } from "../router";
import { titleOf } from "../crumbs";
import { categoryMeta } from "../data";
import Wordmark from "./Wordmark";

/**
 * 全局面包屑。
 *
 * ## 为什么要在全局做，而不是各页面自己拼
 *
 * 面包屑是**位置**，不是页面的一部分：人在任何一页都该能一眼看出自己在哪、怎么退回去。
 * 各页面自己拼的结果是有的页面有一行、有的没有，位置和样式还各不相同。
 *
 * ## 它必须由路由派生
 *
 * 每一段都是 `href()` 算出来的地址，点它等于改 hash，和地址栏永远一致——
 * 这就是「和 URL 形成动态一致性」：不能出现面包屑写着 A、地址栏是 B 的情况。
 * 所以段与段之间不允许藏状态，全部从 `route` 推。
 *
 * 静态段（工作台 / 质检 / 模型名）由 `route` 直接算；深链里的动态名
 * （数据集叫什么、这条记录是谁的第几轮）路由里只有 id，所以页面用
 * `useTrail()` 把自己那一段注册进来，其余仍由路由派生。
 */

export interface Crumb {
  label: string;
  /** 省略 = 当前页，渲染成不可点的最后一段 */
  hash?: string;
}

interface TrailCtx {
  trail: Crumb[];
  set: (t: Crumb[]) => void;
}

const Ctx = createContext<TrailCtx>({ trail: [], set: () => {} });

export function CrumbProvider({ children }: { children: ReactNode }) {
  const [trail, set] = useState<Crumb[]>([]);
  const value = useMemo(() => ({ trail, set }), [trail]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/**
 * 页面注册自己的深链段（数据集名、记录名之类路由里没有的文案）。
 * 传常量数组即可；`deps` 变化时重新注册，卸载时清空。
 */
export function useTrail(trail: Crumb[], deps: unknown[] = []) {
  const { set } = useContext(Ctx);
  const key = JSON.stringify(trail);
  useEffect(() => {
    set(JSON.parse(key) as Crumb[]);
    return () => set([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ...deps]);
}

/** 工作台下的页面都从首页出发：位置要能一眼读成「从哪进来、在哪个台」 */
const HOME: Crumb = { label: "首页", hash: href({ name: "track" }) };

/** 由路由算出的静态段 */
function fromRoute(route: Route, title: string): Crumb[] {
  if (route.name === "about") return [{ label: "关于 YOYI" }];
  // 模型的方向是页签，不是独立页面：深链里多一段方向名，点「模型」回到默认页签
  if (route.name === "models" && route.tab) {
    return [
      { label: "行业追踪", hash: href({ name: "track" }) },
      { label: "模型", hash: href({ name: "models" }) },
      { label: categoryMeta(route.tab).name },
    ];
  }
  // 追踪区：总览是第一段，其余都挂在它下面
  if (route.name === "track") return [{ label: "行业追踪" }];
  return [
    { label: "行业追踪", hash: href({ name: "track" }) },
    { label: title },
  ];
}

export default function Breadcrumbs({
  variant = "bar",
  className = "",
}: {
  variant?: "bar" | "inline";
  /** 调用方自己的版式微调（例如顶栏里要「不伸缩 + 右竖线」）。样式仍然只有一处定义。 */
  className?: string;
}) {
  const route = useRoute();
  const bar = variant === "bar";
  const { trail } = useContext(Ctx);
  const base = fromRoute(route, titleOf(route));

  // 深链段接在静态段后面；静态段最后一项在被深链接管时变成可点
  const segs: Crumb[] = useMemo(() => {
    if (!trail.length) return base;
    const head = base.slice(0, -1);
    const mid = base[base.length - 1];
    return [...head, { ...mid, hash: mid.hash ?? undefined }, ...trail];
  }, [base, trail]);

  // 最后一段是「当前页」，永远不可点
  const items = segs.map((s, i) => (i === segs.length - 1 ? { label: s.label } : s));

  // 追踪区在 ≥1280 是两栏 grid（正文 + 档案概览）。面包屑是「位置」，不占其中一栏的格子：
  // 不横跨两栏它就会占掉第一格，正文被挤进 240px 的右栏、右栏再掉到第二行，整页塌成窄柱。
  return (
    <nav
      className={
        variant === "inline"
          ? `flex flex-none items-center gap-[2px] min-w-0 overflow-hidden whitespace-nowrap pr-1 border-r border-line text-[12px] text-ink-3 ${className}`
          : "flex items-center gap-[2px] h-9 px-8 border-b border-line text-[12px] text-ink-3 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-[760px]:px-4 xl:col-span-full"
      }
      aria-label="面包屑"
    >
      {/* 手机顶栏最左是品牌：返回按钮（若有）在它左边，面包屑在它右边 */}
      {bar && (
        <>
          <a
            className="inline-flex flex-none mr-[2px] min-[761px]:hidden"
            href={href({ name: "track" })}
            aria-label="YOYI 首页"
          >
            <Wordmark className="h-[14px] w-auto" />
          </a>
          <i className="not-italic text-ink-3 min-[761px]:hidden" aria-hidden="true">/</i>
        </>
      )}
      {items.map((c, i) => (
        <span
          key={`${c.label}-${i}`}
          className="inline-flex items-center gap-[7px] min-w-0"
        >
          {i > 0 && <i className="not-italic text-ink-3" aria-hidden="true">/</i>}
          {c.hash ? (
            <a className="no-underline text-ink-3 hover:text-ink hover:underline" href={c.hash}>
              {c.label}
            </a>
          ) : (
            <b
              className={
                bar
                  ? "text-ink font-semibold"
                  : // 最后一段是当前页，长名字要截断而不是把顶栏撑开
                    "block min-w-0 text-ink font-semibold truncate"
              }
              aria-current="page"
            >
              {c.label}
            </b>
          )}
        </span>
      ))}
    </nav>
  );
}
