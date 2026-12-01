import { useRef } from "react";
import { modelsOfCategory } from "../data";
import { CATEGORIES, type CategoryId } from "../types";
import ModelList from "../components/ModelList";
import { href } from "../router";
import { ModelsHeader } from "./pageHeaders";

/**
 * 模型列表。六个方向收成一排页签，不再各占一条路由、一页标题。
 *
 * 默认落在第一个方向（视频生成）——这是站点的主线，也是新读者最可能先找的一组；
 * 方向仍然可深链（`#/track/models/video-gen`），页签点了就改 hash，
 * 后退、分享、面包屑和地址栏说的都是同一件事。
 */
export default function Models({ tab }: { tab?: CategoryId }) {
  const active = tab ?? CATEGORIES[0].id;
  const items = modelsOfCategory(active);
  const tabsRef = useRef<HTMLElement>(null);

  const tabs = (
      <div className="relative mb-3">
      <nav
        ref={tabsRef}
        className="flex gap-6 border-b border-rule overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="模型方向"
      >
        {CATEGORIES.map((c) => {
          const current = c.id === active;
          return (
            <a
              key={c.id}
              className={`flex items-baseline gap-[6px] py-[10px] -mb-px border-b-2 text-[13.5px] transition-colors duration-200 ease-paper ${
                current ? "border-seal text-ink font-semibold" : "border-transparent text-ink-3 hover:text-ink"
              }`}
              href={href({ name: "models", tab: c.id })}
              aria-current={current ? "page" : undefined}
            >
              {c.name}
              <span className={`text-[11.5px] tabular-nums ${current ? "text-seal" : "text-ink-3"}`}>
                {modelsOfCategory(c.id).length}
              </span>
            </a>
          );
        })}
      </nav>
      <button
        type="button"
        className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex min-[761px]:hidden items-center justify-center w-6 h-6 border border-line rounded-badge bg-paper text-ink-2 text-[13px] leading-none cursor-pointer"
        aria-label="还有更多方向，向右翻"
        onClick={() => tabsRef.current?.scrollBy({ left: 120, behavior: "smooth" })}
      >
        ›
      </button>
      </div>

  );

  return (
    <>
      <div className="mb-4 xl:hidden">
        <ModelsHeader tab={tab} />
      </div>
      <ModelList items={items} controlsHeader={tabs} />
    </>
  );
}
