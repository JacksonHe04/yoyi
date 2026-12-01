import {
  EVIDENCE_META,
  type Evidence,
  type Model,
  WEIGHTS_META,
  type Availability,
} from "../types";

/**
 * 参与排名的门槛。1 = 有榜就进位次：
 * 单张主榜（100 行上下）的名次本身可复核，挡掉它只会让列表大半没有位次。
 * 单榜的波动靠徽章里的「N 个榜单」提示，不靠门槛隐藏。
 */
export const MIN_BOARDS_FOR_RANK = 1;

export interface RankInfo {
  /** 平均百分位：各榜 rank/total 的算术平均，跨不同规模的榜可比 */
  avgPct: number;
  /** 参与计算的榜单数 */
  boards: number;
  /** 各榜参评总数的均值，用来提示样本量 */
  avgField: number;
  /** 各榜名次的中位数，仅用于详情页展示 */
  medianRank: number;
}

/**
 * 哪些榜能进站内排序。
 *
 * 排序是「同一把尺上的相对位置」，所以只收主榜：
 * - `Silent` 是 AA 的另一套参评池（81 行，含大量 2025 老模型），和有声主榜不可比；
 * - `A / B` 这类合并行没有单一分母；
 * - `评测·子维度` 只取「综合」那一行，避免同一批评测被按维度重复计入；
 * - DesignArena 只取总榜，子类与总榜是同一批设计模型。
 */
const SPLIT_BOARDS: { prefix: string; keep: string }[] = [{ prefix: "DesignArena", keep: "总榜" }];

export function isRankableBoard(label?: string): boolean {
  if (!label) return false;
  if (label.includes("Silent")) return false;
  if (/\s\/\s/.test(label)) return false;
  if (label.includes("·")) return label.includes("综合");
  const split = SPLIT_BOARDS.find((s) => label.startsWith(s.prefix));
  if (split) return label.includes(split.keep);
  return true;
}

/** 计算平均百分位；不满足门槛时返回 null（不参与排名） */
export function avgRankOf(benchmarks?: Model["benchmarks"]): RankInfo | null {
  const valid = (benchmarks ?? []).filter(
    (b) => (b.rank ?? 0) > 0 && (b.total ?? 0) > 1 && isRankableBoard(b.label),
  );
  if (valid.length < MIN_BOARDS_FOR_RANK) return null;
  // 27 行榜的第 1 名和 167 行榜的第 1 名不能直接平均，先各自归一到百分位
  const avgPct = valid.reduce((acc, b) => acc + b.rank! / b.total!, 0) / valid.length;
  const avgField = valid.reduce((acc, b) => acc + b.total!, 0) / valid.length;
  const ranks = valid.map((b) => b.rank!).sort((a, b) => a - b);
  const medianRank = ranks[Math.floor(ranks.length / 2)];
  return { avgPct, boards: valid.length, avgField, medianRank };
}

/** 全站排名表：只含满足门槛的模型，按平均百分位升序 */
export function buildRankTable(models: Model[]): Map<string, number> {
  const rows = models
    .map((m) => ({ id: m.id, info: avgRankOf(m.benchmarks) }))
    .filter((r): r is { id: string; info: RankInfo } => r.info !== null)
    .sort((a, b) => a.info.avgPct - b.info.avgPct || b.info.boards - a.info.boards);
  const table = new Map<string, number>();
  rows.forEach((r, i) => table.set(r.id, i + 1));
  return table;
}

export function RankBadge({
  benchmarks,
  ordinal,
}: {
  benchmarks?: Model["benchmarks"];
  ordinal?: number;
}) {
  const info = avgRankOf(benchmarks);
  if (!info) return null;
  // 百分位色调：前 5% 用朱色（有依据），15% 以内次级色，其余元信息色
  const tone =
    info.avgPct <= 0.05
      ? "border-seal text-seal"
      : info.avgPct <= 0.15
        ? "text-ink-2"
        : "text-ink-3";
  return (
    <span
      className={`inline-flex items-baseline gap-[3px] flex-none [align-self:start] py-[2px] pr-2 pl-[6px] border border-line rounded-badge text-[11.5px] tabular-nums whitespace-nowrap ${tone}`}
      title={`${info.boards} 个榜单的平均百分位 ${(info.avgPct * 100).toFixed(1)}%（各榜参评数均值 ${Math.round(info.avgField)}）`}
    >
      {ordinal ? (
        <i className="mr-[2px] pr-[5px] border-r border-current not-italic text-[11.5px] opacity-65">
          {ordinal}
        </i>
      ) : null}
      <span className="text-[11.5px] tracking-[0.02em] opacity-70">前</span>
      <b className="font-serif text-[14px] font-semibold tabular-nums">{(info.avgPct * 100).toFixed(1)}%</b>
      <em className="not-italic text-[11.5px] opacity-60 tabular-nums">/{info.boards}榜</em>
    </span>
  );
}

export function EvidenceLine({ marks, label = true }: { marks: Evidence[]; label?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-3 gap-y-0">
      {label && "证据"}
      {marks.map((m) => (
        <span key={m} className="text-seal" title={EVIDENCE_META[m]}>
          {m}
          <em className="ml-1 not-italic text-ink-3">{EVIDENCE_META[m]}</em>
        </span>
      ))}
    </span>
  );
}

export function WeightsBadge({ a }: { a?: Availability }) {
  if (!a) return null;
  const meta = WEIGHTS_META[a.weights];
  return (
    <span
      className={`inline-block px-[5px] py-px rounded-badge text-[11.5px] leading-[1.5] border border-current align-[1px] whitespace-nowrap ${
        a.weights === "open"
          ? "text-ink-2"
          : a.weights === "partial"
            ? "text-ink-2 border-dashed"
            : "text-ink-3" + (a.weights === "unknown" ? " border-dashed" : "")
      }`}
      title={a.note ?? meta.label}
    >
      {meta.label}
    </span>
  );
}

export function Links({ links }: { links?: { label: string; url: string }[] }) {
  if (!links?.length) return <span className="text-ink-3 text-[13px]">官方链接待补</span>;
  return (
    <span className="flex flex-wrap gap-2">
      {links.map((l) => (
        <a
          className="px-[11px] py-[5px] border border-line bg-surface text-ink-2 text-[13px] transition-[border-color,color] duration-200 ease-paper hover:border-ink hover:text-ink"
          key={l.url}
          href={l.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {l.label}
        </a>
      ))}
    </span>
  );
}
