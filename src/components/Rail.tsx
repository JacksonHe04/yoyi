import { useEffect, useState } from "react";
import {
  Boxes,
  BriefcaseBusiness,
  ClipboardList,
  Info,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Rss,
  Users,
} from "lucide-react";
import { MODELS, TEAMS, EVAL_SETS, RECOMMENDATIONS } from "../data";
import { CAREER_TEAMS } from "../data/careers";
import { href, type Route } from "../router";
import { titleOf } from "../crumbs";
import Wordmark from "./Wordmark";

/**
 * 侧栏。本站只有行业追踪一个业务区，外加一页关于：
 *
 *   行业追踪（父项 → 模型 / 团队 / 评测集 / 信息推荐）
 *
 * 分区名就是第一项本身，不再单独占一行小标题：进追踪首页点「行业追踪」，
 * 下面缩进挂各自子项。
 *
 * 不加框、不折叠分区：每个分区只有一行小标题，子项用左边一根竖线递进。
 * 模型不在侧栏里展开六个方向——那层由模型页顶部的页签承担，
 * 侧栏只留一个入口，避免同一层导航在两处各说一遍。
 *
 * 整条侧栏可以收起成图标行（宽度由 App 的栅格变量控制，偏好存在 prefs）：
 * 收起后只留图标，名称交给 title / aria-label，子项前的竖线也一起去掉。
 */

/** 一级项。每一项下都有一条横线，hover 时线转朱色 */
function itemClass(active: boolean, collapsed: boolean) {
  return [
    "group flex gap-[10px] border-b transition-colors duration-200 ease-paper hover:text-ink hover:border-seal",
    collapsed ? "items-center justify-center py-[9px]" : "items-baseline justify-between py-[7px] text-nav",
    active ? "text-ink font-semibold border-seal" : "text-ink-2 border-line",
  ].join(" ");
}

/** 二级项（追踪实体）。贴在左侧竖线里，同样一行一横线 */
function subItemClass(active: boolean, collapsed: boolean) {
  return [
    "group flex items-center gap-[7px] border-b transition-colors duration-200 ease-paper hover:text-ink hover:border-seal",
    collapsed ? "justify-center py-[9px]" : "py-[6px] text-small",
    active ? "text-ink font-semibold border-seal" : "text-ink-3 border-line",
  ].join(" ");
}

function ItemLabel({
  icon: Icon,
  active,
  children,
}: {
  icon: typeof Boxes;
  active: boolean;
  children?: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      <Icon
        className={`size-[13px] shrink-0 stroke-[1.75] transition-colors duration-200 ease-paper group-hover:text-ink ${
          active ? "text-ink" : "text-ink-3"
        }`}
        aria-hidden
      />
      {children}
    </span>
  );
}

/** 计数：等宽；active 时转朱色，与该项的竖线语义一致 */
function ItemNum({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span className={`text-[11.5px] tabular-nums ${active ? "text-seal" : "text-ink-3"}`}>
      {children}
    </span>
  );
}

/**
 * 「行业追踪」数据多久前更新过：HH:MM:SS 每秒走一次，小时位超过 24 继续累加。
 * 起点是构建时注入的数据文件最后提交时间（见 vite.config.ts）。
 */
function TrackFreshness() {
  const updatedAt = Date.parse(__TRACK_UPDATED_AT__);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (Number.isNaN(updatedAt)) return null;

  const seconds = Math.max(0, Math.floor((now - updatedAt) / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  const elapsed = `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;

  return (
    <span
      className="text-[10.5px] leading-none tabular-nums text-seal"
      title={`行业追踪数据更新于 ${new Date(updatedAt).toLocaleString("zh-CN", { hour12: false })}`}
    >
      {elapsed} 前更新
    </span>
  );
}

export default function Rail({
  route,
  collapsed,
  onToggle,
}: {
  route: Route;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const inTrack = route.name !== "about";
  const careersRoute = { name: "careers" } as const;
  const careersTitle = titleOf(careersRoute);
  const careersActive = route.name === "careers";

  /** 方形图标按钮：与收起按钮同一套 */
  const squareBtn =
    "size-[26px] shrink-0 grid place-items-center rounded-badge border border-line bg-surface text-ink-3 hover:text-ink hover:border-rule transition-colors duration-200 ease-paper cursor-pointer disabled:cursor-default";

  return (
    <aside
      id="rail"
      className={`sticky top-0 [align-self:start] h-screen bg-surface border-r border-line flex flex-col max-[760px]:hidden ${
        collapsed ? "px-0 pb-6 items-center" : "pb-7"
      }`}
    >
      {/* logo 区与全局顶栏同高、同一条下沿线：两条线在同一条水平线上 */}
      <div
        className={`flex-none flex items-center h-[var(--spacing-topbar)] border-b border-rule ${
          collapsed ? "w-full justify-center" : "px-[22px]"
        }`}
      >
        <a
          className={`inline-flex items-end gap-2 ${collapsed ? "justify-center" : ""}`}
          href={href({ name: "track" })}
          aria-label="YOYI 首页"
        >
          <Wordmark className={collapsed ? "h-4 w-auto" : "h-5 w-auto"} />
          {!collapsed && (
            <span className="pb-[1px] text-[11px] leading-none tabular-nums text-seal" title={`版本 ${__APP_VERSION__}`}>
              v{__APP_VERSION__}
            </span>
          )}
        </a>
      </div>

      <nav className={`flex flex-col gap-7 ${collapsed ? "w-full mt-6" : "px-[22px] mt-7"}`} aria-label="导航">
        <section>
          <a
            className={itemClass(inTrack && route.name === "track", collapsed)}
            href={href({ name: "track" })}
            aria-current={inTrack && route.name === "track" ? "page" : undefined}
            aria-label={collapsed ? "行业追踪" : undefined}
            title={collapsed ? "行业追踪" : undefined}
          >
            <ItemLabel icon={LayoutGrid} active={inTrack && route.name === "track"}>
              {collapsed ? null : "行业追踪"}
            </ItemLabel>
            {!collapsed && <TrackFreshness />}
          </a>
          <div className={`flex flex-col mt-[2px] ${collapsed ? "" : "pl-3 border-l border-line"}`}>
            <a
              className={`${subItemClass(route.name === "models", collapsed)} ${collapsed ? "" : "justify-between"}`}
              href={href({ name: "models" })}
              aria-current={route.name === "models" ? "page" : undefined}
              aria-label={collapsed ? "模型" : undefined}
              title={collapsed ? "模型" : undefined}
            >
              <ItemLabel icon={Boxes} active={route.name === "models"}>
                {collapsed ? null : "模型"}
              </ItemLabel>
              {!collapsed && <ItemNum active={route.name === "models"}>{MODELS.length}</ItemNum>}
            </a>
            <a
              className={`${subItemClass(route.name === "teams" || route.name === "team", collapsed)} ${collapsed ? "" : "justify-between"}`}
              href={href({ name: "teams" })}
              aria-current={route.name === "teams" || route.name === "team" ? "page" : undefined}
              aria-label={collapsed ? "团队" : undefined}
              title={collapsed ? "团队" : undefined}
            >
              <ItemLabel icon={Users} active={route.name === "teams" || route.name === "team"}>
                {collapsed ? null : "团队"}
              </ItemLabel>
              {!collapsed && (
                <ItemNum active={route.name === "teams" || route.name === "team"}>{TEAMS.length}</ItemNum>
              )}
            </a>
            <a
              className={`${subItemClass(careersActive, collapsed)} ${collapsed ? "" : "justify-between"}`}
              href={href(careersRoute)}
              aria-current={careersActive ? "page" : undefined}
              aria-label={collapsed ? careersTitle : undefined}
              title={collapsed ? careersTitle : undefined}
            >
              <ItemLabel icon={BriefcaseBusiness} active={careersActive}>
                {collapsed ? null : careersTitle}
              </ItemLabel>
              {!collapsed && <ItemNum active={careersActive}>{CAREER_TEAMS.length}</ItemNum>}
            </a>
            <a
              className={`${subItemClass(route.name === "evals" || route.name === "eval", collapsed)} ${collapsed ? "" : "justify-between"}`}
              href={href({ name: "evals" })}
              aria-current={route.name === "evals" || route.name === "eval" ? "page" : undefined}
              aria-label={collapsed ? "评测集" : undefined}
              title={collapsed ? "评测集" : undefined}
            >
              <ItemLabel icon={ClipboardList} active={route.name === "evals" || route.name === "eval"}>
                {collapsed ? null : "评测集"}
              </ItemLabel>
              {!collapsed && (
                <ItemNum active={route.name === "evals" || route.name === "eval"}>{EVAL_SETS.length}</ItemNum>
              )}
            </a>
            <a
              className={`${subItemClass(route.name === "readings", collapsed)} ${collapsed ? "" : "justify-between"}`}
              href={href({ name: "readings" })}
              aria-current={route.name === "readings" ? "page" : undefined}
              aria-label={collapsed ? "信息推荐" : undefined}
              title={collapsed ? "信息推荐" : undefined}
            >
              <ItemLabel icon={Rss} active={route.name === "readings"}>
                {collapsed ? null : "信息推荐"}
              </ItemLabel>
              {!collapsed && <ItemNum active={route.name === "readings"}>{RECOMMENDATIONS.length}</ItemNum>}
            </a>
          </div>
        </section>
      </nav>

      <div className={`mt-auto w-full ${collapsed ? "" : "px-[22px] pt-[14px] border-t border-line"}`}>
        {/* 底行：关于在左，收起只剩一个方形图标 */}
        <div className={`mt-[8px] flex items-center ${collapsed ? "justify-center gap-[6px]" : "justify-between"}`}>
          <a
            className={
              collapsed
                ? squareBtn
                : `text-[12px] no-underline transition-colors duration-200 ease-paper hover:text-ink ${
                    route.name === "about" ? "text-ink font-semibold" : "text-ink-3"
                  }`
            }
            href={href({ name: "about" })}
            aria-current={route.name === "about" ? "page" : undefined}
            aria-label={collapsed ? "关于 YOYI" : undefined}
            title={collapsed ? "关于 YOYI" : undefined}
          >
            {collapsed ? <Info className="size-[13px] shrink-0 stroke-[1.75]" aria-hidden /> : "关于 YOYI"}
          </a>
          <button
            type="button"
            className={squareBtn}
            onClick={onToggle}
            aria-label={collapsed ? "展开侧栏" : "收起侧栏"}
            aria-expanded={!collapsed}
            aria-controls="rail"
            title={collapsed ? "展开侧栏" : "收起侧栏"}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-[13px] shrink-0 stroke-[1.75]" aria-hidden />
            ) : (
              <PanelLeftClose className="size-[13px] shrink-0 stroke-[1.75]" aria-hidden />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
