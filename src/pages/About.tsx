import { ExternalLink } from "lucide-react";
import { EVAL_SETS, MODELS, RECOMMENDATIONS, TEAMS } from "../data";
import { BRAND_ZH, WINDOW } from "../types";

const COUNTS = [
  { label: "入档模型", n: MODELS.length },
  { label: "在跟团队", n: TEAMS.length },
  { label: "公开基准", n: EVAL_SETS.length },
  { label: "信息推荐", n: RECOMMENDATIONS.length },
];

/** 提交时间按本地时区显示成 MM-DD HH:mm；坏值原样退回 */
function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 更新日志：平台自己的最近提交（构建时由 vite.config.ts 注入） */
function LogPanel() {
  if (__GIT_COMMITS__.length === 0) {
    return <p className="m-0 text-ink-3 text-[12.5px]">这个构建取不到提交记录。</p>;
  }
  return (
    <ol className="m-0 p-0 list-none max-w-[640px]">
      {__GIT_COMMITS__.map((c) => (
        <li key={c.hash} className="py-3 border-b border-line first:pt-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-ink-3 text-[11.5px] tabular-nums">{fmtTime(c.date)}</span>
            <span className="text-ink-3 text-[11.5px] font-mono">{c.hash}</span>
            <span className="text-ink-2 text-[12px]">{c.authors.join(" · ")}</span>
          </div>
          <p className="m-0 mt-[6px] text-ink text-[13px] leading-[1.6]">{c.subject}</p>
          {c.bullets.length > 0 && (
            <ul className="m-0 mt-[6px] pl-5 list-disc text-ink-2 text-[12.5px] leading-[1.7]">
              {c.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

export default function About() {
  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(200px,240px)] xl:gap-x-10 xl:[align-items:start]">
      <div className="min-w-0">
        <h1 className="sr-only">更新日志</h1>

        <nav className="flex items-center gap-5 border-b border-rule" aria-label="关于页" role="tablist">
          <span
            role="tab"
            aria-selected
            className="-mb-px py-[9px] border-b-2 border-seal text-ink text-[13.5px] font-semibold"
          >
            更新日志
          </span>
          {/* 关于作者不在站内：用新标签页打开，图标说明它会跳走 */}
          <a
            className="inline-flex items-center gap-1 -mb-px py-[9px] border-b-2 border-transparent text-ink-3 text-[13.5px] no-underline transition-colors duration-200 ease-paper hover:text-ink"
            href="https://inon.space/?from=yoyi"
            target="_blank"
            rel="noopener noreferrer"
            title="在新标签页打开 inon.space（带来源 from=yoyi）"
          >
            关于作者
            <ExternalLink className="size-[12px] shrink-0 stroke-[1.75]" aria-hidden />
          </a>
        </nav>

        <div className="pt-5" role="tabpanel">
          <LogPanel />
        </div>
      </div>

      {/* 右侧固定栏：站点说明与六个口径，滚动时跟着走 */}
      <aside
        className="hidden xl:block xl:sticky xl:top-[62px] xl:pt-5"
        aria-label="关于站点"
      >
        <p className="m-0 mb-[10px] text-ink-3 text-[11.5px] tracking-[0.04em]">关于</p>
        <p className="m-0 mb-[10px] text-ink-2 text-[12px] leading-[1.7]">
          YOYI 是一个{BRAND_ZH}：把每个模型结论拆回证据——谁说的、凭什么、现在拿不拿得到。名字是 You Observe,
          and You Imagine。
        </p>
        <p className="m-0 mb-[10px] text-ink-2 text-[12px] leading-[1.7]">
          这里只放行业追踪：模型、团队、评测集与信息推荐，每日 02:00 更新。全站内容与数据都在公开仓库里，欢迎核对出处。
        </p>
        <p className="m-0 mb-[16px] text-ink-3 text-[11.5px] leading-[1.7]">
          权重拿不到就写拿不到，厂商自评和第三方实测分开记。当前版本 v{__APP_VERSION__}。
        </p>

        <dl className="m-0 flex flex-col gap-[7px]">
          {COUNTS.map((c) => (
            <div
              key={c.label}
              className="flex items-baseline justify-between gap-3 border-b border-line pb-[6px]"
            >
              <dt className="text-ink-3 text-[12px]">{c.label}</dt>
              <dd className="m-0 text-ink font-serif text-[15px] tabular-nums">{c.n}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-[6px]">
            <dt className="text-ink-3 text-[12px]">覆盖范围</dt>
            <dd className="m-0 text-ink font-serif text-[15px] tabular-nums">
              {WINDOW.from} — {WINDOW.to}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-[6px]">
            <dt className="text-ink-3 text-[12px]">读数日期</dt>
            <dd className="m-0 text-ink font-serif text-[15px] tabular-nums">{WINDOW.updated}</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}
