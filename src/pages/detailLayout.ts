/**
 * 详情页（模型 / 团队 / 评测集）共用的外壳类名。
 *
 * 这三类页面的骨架是同一套：一条返回行 → 抬头 → 一串章节。
 * 以前靠 `.model` / `.model-head` / `.sect` 这些共享 CSS 类保持一致，
 * 迁到工具类之后，一致性必须由「同一份字符串」来保证——否则改一处、
 * 另外两处就会慢慢漂。要调配版就在这里改，三个页面一起生效。
 *
 * 依据：docs/brand.md §5（抬头）/ §6.3（不做卡片，靠线与留白）。
 */

/** 页面主体。≥1280 让出右侧 240px 给出处栏；只有模型页有出处栏 */
export const DETAIL_ARTICLE =
  "block xl:grid xl:grid-cols-[minmax(0,1fr)_240px] xl:gap-x-12 xl:[align-items:start]";

/**
 * 没有出处栏的详情页（团队 / 评测集）用单列。
 * 两列网格会把平铺的子元素按 DOM 顺序塞进左右两栏：标题落到右边、章节左右交替。
 */
export const DETAIL_ARTICLE_SINGLE = "block";

/** 顶部元信息行（计数 / 更新时间）。返回交给全局面包屑，这里不再放「← 返回」 */
export const DETAIL_META = "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-ink-3 text-[12.5px] tabular-nums";

/** 抬头 */
export const DETAIL_HEAD = "flex [align-items:flex-start] gap-4 mt-[22px]";
export const DETAIL_HEAD_MAIN = "flex-[1_1_auto] min-w-0";

/** 副行：机构 / 日期 / 权重徽章 */
export const DETAIL_ORG = "flex flex-wrap items-baseline gap-x-3 gap-y-1 mt-2 mb-0 text-ink-3 text-[13px]";

/** 一句话判断 */
export const DETAIL_VERDICT =
  "mt-[14px] mb-0 max-w-[var(--container-measure)] text-ink-2 text-[14.5px]";

/** 章节：上边一条通栏线，标题小字、正文单列 */
export const SECT = "mt-12 pt-4 border-t border-rule";
export const SECT_H2 = "mt-0 mb-3 font-sans text-[12px] font-semibold tracking-[0.04em] text-ink-3";
/** 章节正文。注意 `.sect p`（0,1,1）在旧样式里压过所有单类规则，这里保持一致 */
export const SECT_P = "m-0 max-w-[var(--container-measure)] text-ink-2 text-[14px]";
