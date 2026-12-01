import { createContext, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import BackButton, { BackProvider, useBackTarget } from "./BackButton";
import Breadcrumbs from "./Breadcrumbs";
import Wordmark from "./Wordmark";
import { href } from "../router";

/**
 * 全局顶栏。每条路由都只有这一条：
 *
 *   左＝返回 + 手机字标 + 面包屑；右＝页面自己的动作（通过 <TopBarSlot> 塞进来）
 *
 * 返回按钮由页面用 `useBack()` 注册目标地址，位置和样式只在这里定义——
 * 它是顶栏最左侧的一个方框图标，永远在面包屑左边。
 *
 * 高度固定成 --spacing-topbar，下沿用同一根线——侧栏 logo 区也按这个高度对齐，
 * 两条线在同一条水平线上。栏内放什么由页面决定，但都只能占这一行。
 */

const SlotCtx = createContext<HTMLElement | null>(null);

/** 页面把自己的顶栏动作塞进全局顶栏（portal 到右槽；没有顶栏时什么也不画） */
export function TopBarSlot({ children }: { children: ReactNode }) {
  const slot = useContext(SlotCtx);
  if (!slot) return null;
  return createPortal(children, slot);
}

export default function TopBar({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <SlotCtx.Provider value={slot}>
      <BackProvider>
        <TopBarRow slotRef={setSlot}>{children}</TopBarRow>
      </BackProvider>
    </SlotCtx.Provider>
  );
}

function TopBarRow({
  slotRef,
  children,
}: {
  slotRef: (el: HTMLElement | null) => void;
  children: ReactNode;
}) {
  const back = useBackTarget();
  return (
    <>
      <div
        id="topbar"
        className="sticky top-0 z-30 flex flex-none items-center gap-2 h-[var(--spacing-topbar)] px-8 border-b border-rule bg-paper max-[760px]:px-4"
      >
        {back && <BackButton {...back} />}
        <a
          className="inline-flex flex-none min-[761px]:hidden"
          href={href({ name: "track" })}
          aria-label="YOYI 首页"
        >
          <Wordmark className="h-[14px] w-auto" />
        </a>
        {/* 面包屑放进可裁的弹性壳：它自己声明了 flex-none，直接放在行里会跟动作区抢宽 */}
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <Breadcrumbs variant="inline" className="min-w-0" />
        </div>
        {/* 动作槽不参与收缩：盒子一被压到 0，按钮会被 overflow 裁没（导出「消失」的真实原因）。
            让面包屑让位，动作区按内容宽度始终可见。 */}
        <div
          ref={slotRef}
          className="flex items-center gap-2 ml-auto flex-none min-w-0"
        />
      </div>
      {children}
    </>
  );
}
