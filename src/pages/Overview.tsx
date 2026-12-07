import { useState } from "react";
import { EVAL_SETS, MODELS, RECOMMENDATIONS, TEAMS, modelsOfCategory } from "../data";
import { CAREER_TEAMS } from "../data/careers";
import { CATEGORIES } from "../types";
import { href } from "../router";
import { titleOf } from "../crumbs";

/** 入档时间：老数据的 fetched 是 yy-mm-dd，新数据是 yyyy-mm-dd，先归一化再比较 */
const addedAt = (m: { fetched?: string }) =>
  m.fetched ? (m.fetched.length === 10 ? m.fetched.slice(2) : m.fetched) : "";

const latestOf = (items: { checkedAt?: string }[]) =>
  items.reduce((max, x) => ((x.checkedAt ?? "") > max ? x.checkedAt! : max), "");

/** 方向卡里的「最近几条」按模型自己的日期取，和右栏最新模型同一口径 */
const recent = <T extends { date: string }>(items: T[]): T[] =>
  [...items]
    .filter((m) => /^\d{2}-\d{2}-\d{2}$/.test(m.date))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 20);

const latestAdded = (items: { fetched?: string }[]) =>
  items.reduce((max, x) => (addedAt(x) > max ? addedAt(x) : max), "");

const DIRECTORY = [
  { label: "模型", n: MODELS.length, route: { name: "models" } as const, updated: latestAdded(MODELS) },
  { label: "团队", n: TEAMS.length, route: { name: "teams" } as const, updated: latestOf(TEAMS) },
  { label: titleOf({ name: "careers" }), n: CAREER_TEAMS.length, route: { name: "careers" } as const, updated: latestOf(CAREER_TEAMS.map(({ profile }) => profile)) },
  { label: "评测集", n: EVAL_SETS.length, route: { name: "evals" } as const, updated: latestOf(EVAL_SETS) },
  { label: "信息推荐", n: RECOMMENDATIONS.length, route: { name: "readings" } as const, updated: latestOf(RECOMMENDATIONS) },
];

const SUBSCRIBE_PROMPT = `请帮我订阅 YOYI 多模态行业追踪（多模态模型/团队/评测集档案平台）的每日更新：

1. 读取技能说明并安装成技能：https://yoyi.inon.space/subscribe/yoyi-track.md
   —— 把正文保存为当前项目的 .agents/skills/yoyi-track-daily/SKILL.md（保留 frontmatter）。
2. 用这个技能创建每天 09:30 的定时任务：拉取 https://yoyi.inon.space/subscribe/latest.json，和上一次快照对比，
   给我 5 行以内的摘要（新增模型、读数变化、新增团队/评测集/推荐）。
3. 快照地址需要公司内网和登录态；curl 被 302 到登录页时改用浏览器抓取。取不到就如实告诉我，不要编数据。只读，不要修改平台上的任何内容。`;

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  }
}

export default function Overview() {
  const [copyState, setCopyState] = useState<"idle" | "ok" | "fail">("idle");

  const subscribe = async () => {
    const ok = await copyText(SUBSCRIBE_PROMPT);
    setCopyState(ok ? "ok" : "fail");
    if (ok) setTimeout(() => setCopyState("idle"), 2500);
  };

  return (
    <>
      <h1 className="sr-only">行业追踪</h1>

      <section aria-label="订阅" className="mb-6 p-5 border border-rule bg-surface">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="m-0 font-serif text-[19px] font-semibold leading-[1.35]">让 Agent 每天替你盯这份行业追踪</h2>
          <a
            className="text-ink-2 text-[13px] underline underline-offset-[3px] [text-decoration-color:var(--color-line)] transition-colors duration-200 ease-paper hover:text-seal"
            href="/subscribe/yoyi-track.html"
            target="_blank"
            rel="noopener noreferrer"
          >
            技能说明
          </a>
        </div>
        <p className="mt-2 mb-0 text-ink-2 text-[13px] leading-[1.7]">
          这里把多模态模型的发布、榜单读数、团队与评测集整理成一张可核对的档案，每天 02:00 自动更新，
          现在覆盖 {MODELS.length} 个模型、{TEAMS.length} 个团队、{EVAL_SETS.length} 套评测集、{RECOMMENDATIONS.length} 条推荐。
          订阅不是 RSS：复制下面这段 Prompt，粘贴给你的任意 Agent，它会安装一个只读技能并建好每日定时任务，
          以后每天早上给你一份变化摘要，也能随时回答“这个方向有什么”“某个榜现在怎么排”。
        </p>
        <div className="mt-4">
          <button
            type="button"
            className="inline-flex items-center gap-2 px-4 py-[9px] border border-ink bg-ink text-paper text-[13px] leading-none cursor-pointer transition-opacity duration-200 ease-paper hover:opacity-90"
            onClick={subscribe}
          >
            {copyState === "ok" ? "已复制，粘贴给 Agent" : copyState === "fail" ? "复制失败，请手动选择" : "复制订阅 Prompt"}
          </button>
        </div>
      </section>

      <section aria-label="入口">
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3 m-0 p-0 list-none">
          {DIRECTORY.map((d) => (
            <li key={d.label}>
              <a
                className="flex flex-col gap-3 h-full p-4 border border-line transition-[background-color,box-shadow,border-color] duration-200 ease-paper hover:bg-wash hover:shadow-[inset_2px_0_0_var(--color-seal)] hover:border-rule"
                href={href(d.route)}
              >
                <span className="font-serif text-[16px] font-semibold">{d.label}</span>
                <span className="text-ink font-serif text-[28px] leading-none tabular-nums">{d.n}</span>
                <span className="mt-auto text-ink-3 text-[11.5px] tabular-nums">
                  {d.updated ? `更新 ${d.updated}` : "待补更新时间"}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="pt-12">
        <h2 className="m-0 mb-[18px]">追踪方向</h2>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-x-10 gap-y-0 m-0 p-0 list-none border-t border-rule">
          {CATEGORIES.map((c) => {
            const items = modelsOfCategory(c.id);
            return (
              <li key={c.id}>
                <a className="flex flex-col gap-[9px] h-full px-[10px] pt-[18px] pb-5 border-b border-line transition-[background-color,box-shadow] duration-200 ease-paper hover:bg-wash hover:shadow-[inset_2px_0_0_var(--color-seal)]" href={href({ name: "models", tab: c.id })}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-serif text-[19px] font-semibold">{c.name}</span>
                    <span className="text-ink-2 text-[13px] tabular-nums">{items.length}</span>
                  </span>
                  <span className="text-ink-3 text-[12.5px] leading-[1.65]">{c.blurb}</span>
                  <span className="text-ink-2 text-[12px]">
                    {recent(items).slice(0, 3).map((m) => m.name).join("、")}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

    </>
  );
}
