import { Compass, Info } from "lucide-react";
import { href, type Route } from "../router";

/**
 * 手机底栏。只有两个入口：行业追踪 / 关于。
 *
 * 追踪区其余页面（模型、团队、评测集、信息推荐）已经在总览页有目录，
 * 桌面的侧栏铺开全部子项，手机靠总览做二级分发，不在底栏堆图标。
 */
const TABS = [
  { id: "track", label: "行业追踪", icon: Compass },
  { id: "about", label: "关于", icon: Info },
] as const;

export default function BottomNav({ route }: { route: Route }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)] min-[761px]:hidden"
      aria-label="主导航"
    >
      {TABS.map(({ id, label, icon: Icon }) => {
        const active = route.name === id;
        return (
          <a
            key={id}
            className={`group flex flex-1 flex-col items-center gap-[5px] pt-[9px] pb-[8px] text-[11px] leading-none tracking-[0.02em] transition-colors duration-200 ease-paper ${
              active ? "text-ink font-semibold" : "text-ink-3"
            }`}
            href={href(id === "track" ? { name: "track" } : { name: "about" })}
            aria-current={active ? "page" : undefined}
          >
            <Icon
              className={`size-5 shrink-0 transition-colors duration-200 ease-paper ${
                active ? "text-seal" : "text-ink-3 group-hover:text-ink"
              }`}
              strokeWidth={1.6}
              aria-hidden
            />
            {label}
          </a>
        );
      })}
    </nav>
  );
}
