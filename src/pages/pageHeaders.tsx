import { EVAL_SETS, RECOMMENDATIONS, TEAMS, categoryMeta, modelsOfCategory } from "../data";
import { CATEGORIES, type CategoryId } from "../types";
import { buildRankTable } from "../components/atoms";

/**
 * 行业追踪子页面的标题区。同一份内容有两个位置：
 * 宽屏渲染在右栏（替掉原来的「追踪概览」），窄屏回到列表上方。
 * 两处都只渲染标记，不持有状态，避免两份内容漂移。
 */

const COUNT = "flex flex-wrap items-baseline gap-x-[18px] gap-y-1 mt-[14px] mb-0 text-ink-3 text-[12px] tracking-[0.02em] tabular-nums";
const DESC = "mt-3 mb-0 text-ink-2 text-[13.5px] leading-[1.7]";

export function ModelsHeader({ tab }: { tab?: CategoryId }) {
  const active = tab ?? CATEGORIES[0].id;
  const meta = categoryMeta(active);
  const items = modelsOfCategory(active);
  const withEvidence = items.filter((m) => m.evidence.includes("①")).length;

  return (
    <header>
      <h1 className="m-0">模型</h1>
      <p className={DESC}>{meta.blurb}</p>
      <p className={COUNT}>
        <span>{items.length} 个模型</span>
        <span>{withEvidence} 条有第三方榜单</span>
      </p>
      <p className="mt-[14px] mb-0 text-ink-3 text-[12px] leading-[1.7]">
        按主榜百分位均值排序；Silent、子维度与合并行只作读数，不参与排序。只挂 1 张主榜的位次波动更大。本组 {buildRankTable(items).size} 条进入排名。
      </p>
      {active === "vision" && (
        <p className="mt-[8px] mb-0 text-ink-3 text-[12px] leading-[1.7]">
          注意：LMArena 是盲测偏好（167 行），MMMU-Pro 是客观准确率（27 行），两把尺不同；这里的位次只是百分位并列，不是一个统一结论——引用时请说明来自哪张榜。
        </p>
      )}
    </header>
  );
}

export function TeamsHeader() {
  return (
    <header>
      <h1 className="m-0">团队</h1>
      <p className={DESC}>谁在做这些模型，各自押在什么路线上。</p>
      <p className={COUNT}>
        <span>{TEAMS.length} 个团队</span>
      </p>
    </header>
  );
}

const EVAL_READINGS = [
  { title: "「像不像」", body: "分布质量与观感：FVD / VBench 一类。便宜、覆盖面广，但只测分层面视觉质量，不测物理与可控性，跨论文数字通常不可直接比。" },
  { title: "「对不对」", body: "物理与因果：VideoPhy、VideoPhy-2、Physics-IQ、PhyGenBench。结论常与厂商宣传相反——VideoPhy 当时最佳模型语义与物理联合通过只有 39.6%，困难子集只有 22%。" },
  { title: "「有没有用」", body: "决策导向：WorldGym 一类。测「在世界模型里做评测，能不能保持策略排序」，这一层还没有共识。" },
];

export function EvalsHeader() {
  return (
    <header>
      <h1 className="m-0">评测集</h1>
      <p className={DESC}>一个模型好不好，取决于拿什么量它。这里收的是公开基准：谁维护、量什么、基线大概多少、引用时要注意什么。</p>
      <p className={COUNT}>
        <span>{EVAL_SETS.length} 套公开基准</span>
      </p>
      <p className="mt-6 mb-[10px] text-ink-3 text-[11.5px] tracking-[0.04em]">同一套分数，量的是三件事</p>
      <ul className="m-0 p-0 list-none flex flex-col gap-[10px]">
        {EVAL_READINGS.map((r) => (
          <li key={r.title} className="p-3 border border-line text-ink-2 text-[12px] leading-[1.65]">
            <b className="text-ink font-semibold">{r.title}</b>
            {r.body}
          </li>
        ))}
      </ul>
    </header>
  );
}

export function ReadingsHeader() {
  return (
    <header>
      <h1 className="m-0">信息推荐</h1>
      <p className={DESC}>值得花时间听和看的东西——播客、访谈、演讲、论文与榜单。选的标准只有一个：讲的人是真的在做这件事，而且把判断讲出来了。</p>
      <p className={COUNT}>
        <span>{RECOMMENDATIONS.length} 条</span>
        <span>中文 {RECOMMENDATIONS.filter((r) => r.lang === "中文").length} / 英文 {RECOMMENDATIONS.filter((r) => r.lang === "英文").length}</span>
      </p>
    </header>
  );
}
