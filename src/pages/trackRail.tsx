import { MODELS, getTeam } from "../data";
import { WINDOW } from "../types";
import { href } from "../router";

/**
 * 行业追踪右栏：上面是口径，下面是最新模型。
 * 只有列表自己滚动——标题、口径和页面主区域都留在原位。
 */
const LATEST = [...MODELS]
  .filter((m) => /^\d{2}-\d{2}-\d{2}$/.test(m.date))
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, 40);

export default function TrackRail() {
  return (
    <>
      <p className="m-0 mb-[10px] text-ink-3 text-[11.5px] tracking-[0.04em]">追踪概览</p>
      <dl className="m-0 flex flex-col gap-[7px]">
        <div className="flex items-baseline justify-between gap-3 border-b border-line pb-[6px]">
          <dt className="text-ink-3 text-[12px]">开源模型</dt>
          <dd className="m-0 text-ink font-serif text-[15px] tabular-nums">
            {MODELS.filter((m) => m.availability?.weights === "open").length}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-b border-line pb-[6px]">
          <dt className="text-ink-3 text-[12px]">读数日期</dt>
          <dd className="m-0 text-ink font-serif text-[15px] tabular-nums">{WINDOW.updated}</dd>
        </div>
      </dl>

      <div className="flex items-baseline justify-between gap-2 mt-[26px] mb-[10px]">
        <p className="m-0 text-ink-3 text-[11.5px] tracking-[0.04em]">最新模型</p>
        <a
          className="text-ink-3 text-[11.5px] no-underline transition-colors duration-200 ease-paper hover:text-seal"
          href={href({ name: "models" })}
        >
          查看全部 →
        </a>
      </div>

      <ul className="m-0 -mr-2 pr-2 p-0 list-none overflow-y-auto max-h-[calc(100vh-330px)] [scrollbar-width:thin]">
        {LATEST.map((m) => (
          <li key={m.id} className="py-[9px] border-b border-line last:border-b-0">
            <div className="flex items-baseline justify-between gap-2">
              <a
                className="min-w-0 font-serif text-[13px] font-semibold leading-[1.4] truncate no-underline text-ink transition-colors duration-200 ease-paper hover:text-seal"
                href={href({ name: "model", id: m.id })}
                title={m.name}
              >
                {m.name}
              </a>
              <span className="flex-none text-ink-3 text-[11px] tabular-nums">{m.date}</span>
            </div>
            <div className="mt-[2px] flex items-baseline justify-between gap-2 text-[11px]">
              <a
                className="min-w-0 truncate text-ink-3 no-underline transition-colors duration-200 ease-paper hover:text-seal"
                href={href({ name: "team", id: m.teamId })}
              >
                {getTeam(m.teamId)?.name ?? m.org}
              </a>
            </div>
            <p className="m-0 mt-[3px] text-ink-3 text-[11px] leading-[1.55] overflow-hidden [display:-webkit-box] [-webkit-line-clamp:2] [-webkit-box-orient:vertical]">
              {m.headline}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
