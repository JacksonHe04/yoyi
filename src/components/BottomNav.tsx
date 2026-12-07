import { BriefcaseBusiness, Compass, Info } from "lucide-react";
import { href, type Route } from "../router";
import { titleOf } from "../crumbs";

/**
 * 手机底栏直达行业追踪、求职和关于，其余追踪页面从总览进入。
 */
const TABS = [
  { id: "track", label: "行业追踪", icon: Compass },
  { id: "careers", label: titleOf({ name: "careers" }), icon: BriefcaseBusiness },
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
            href={href({ name: id })}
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
