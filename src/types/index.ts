export type CategoryId =
  | "video-gen"
  | "image-gen"
  | "vision"
  | "realtime"
  | "three-d"
  | "jepa";

export type Evidence = "①" | "②" | "③";
/** 一条榜单成绩：某个评测集上的名次 */
export interface BenchmarkResult {
  /** 对应 eval-sets 的 id；厂商自建且未单列的榜单可留空 */
  evalId?: string;
  /** 榜单 / 赛道名，如「AA 图像 Arena」「DesignArena 人物肖像」 */
  label: string;
  /** 名次（从 1 开始）；只有指标读数、没有榜位时留空 */
  rank?: number;
  /** 该榜/该赛道的参评总数；与 rank 必须同时有或同时无 */
  total?: number;
  /** 分数或 Elo，可缺 */
  score?: string;
  /** 指标名（只有读数、没有榜位时用），如「MMMU」「OmniDocBench」 */
  metric?: string;
  /** 指标读数，与 metric 配对 */
  value?: string;
  /** 读数日期 yy-mm-dd */
  date: string;
  /** 口径备注：如「开放权重子榜」「厂商自报」 */
  note?: string;
}

/** 这条数据是怎么核实的。进数据必须先有值，unverified 的会在页面上被标出来 */
export type VerifyLevel =
  | "official"
  | "third-party"
  | "vendor"
  | "internal"
  | "unverified";

export interface LinkRef {
  label: string;
  url: string;
}

/** 技术架构 / 原理标签，如 自回归、Diffusion、JEPA */
export type ArchTag =
  | "自回归" | "Diffusion" | "DiT" | "MoE" | "VAE / 潜空间" | "JEPA"
  | "Flow Matching" | "蒸馏" | "KV Cache" | "因果生成" | "3DGS" | "NeRF"
  | "前馈重建" | "VLM" | "Transformer" | "两阶段生成" | "世界模型";

export interface Spec {
  label: string;
  value: string;
}

/** 能不能真的拿到手：权重是否开放、有没有 API、什么价钱 */
export interface Availability {
  weights: "open" | "closed" | "partial" | "unknown";
  repo?: string;
  license?: string;
  downloads?: number;
  api?: string;
  price?: string;
  note?: string;
}

/**
 * 权重四态。措辞统一在这里：徽章、筛选器、引用都用 `label`。
 * 权重开源即可视为开源模型；训练开源、数据开源属于另外的开源标签，另行标注。
 */
export const WEIGHTS_META: Record<Availability["weights"], { label: string }> = {
  open: { label: "开源" },
  partial: { label: "部分开源" },
  closed: { label: "闭源" },
  unknown: { label: "待确认" },
};

export interface Verification {
  level: VerifyLevel;
  at: string;
  note?: string;
}

export interface Model {
  id: string;
  name: string;
  org: string;
  teamId: string;
  date: string;
  category: CategoryId;
  /** 归在视频生成下，但属于编辑类 */
  kind?: "edit";
  evidence: Evidence[];
  /** 在评测集上的表现；没有可复核名次就不要编 */
  benchmarks?: BenchmarkResult[];
  headline: string;
  verdict: string;
  specs: Spec[];
  /** 技术架构/原理标签；不确定就留空，不要猜 */
  arch?: ArchTag[];
  note?: string;
  baseline?: boolean;
  links?: LinkRef[];
  availability?: Availability;
  /* ── 以下为事实层字段（原来单独的「目录」） ── */
  repo?: string | null;
  downloads?: number | null;
  likes?: number | null;
  license?: string | null;
  licenseLink?: string;
  tags?: string[];
  variants?: number;
  variantNames?: string[];
  variantRepos?: string[];
  api?: string;
  pricePerSecond?: number | null;
  priceNote?: string;
  released?: string;
  sources?: LinkRef[];
  fetched?: string;
  status?: "active" | "retired";
  retiredAt?: string;
  retiredNote?: string;
  /** 是否已做过能力判断 */
  assessed?: boolean;
  /** 同一族下其他评估条目的要点（合并后保留） */
  relatedAssessments?: { name: string; headline: string; specs: Spec[] }[];
  verified?: Verification;
}

export type TeamKind = "大厂" | "创业" | "高校";
/** 国内 / 国外 */
export type TeamRegion = "国内" | "国外";

export interface Team {
  id: string;
  name: string;
  nameEn: string;
  kind: TeamKind;
  region: TeamRegion;
  focus: string[];
  note: string;
  links: LinkRef[];
  /** 汇总项（如「学术团队」），不是真实团队：排序靠后，不进「模型最多」榜 */
  aggregate?: boolean;
  /** 没有可核实官网时的说明，避免页面看起来像坏了 */
  noSiteNote?: string;
  /** 这条记录最近一次核对的时间（yy-mm-dd） */
  checkedAt?: string;
}

export const CAREER_CHANNEL_LABELS = {
  official: "官方招聘",
  boss: "BOSS 直聘",
  platform: "其他招聘平台",
} as const;

export type CareerChannelKind = keyof typeof CAREER_CHANNEL_LABELS;

export interface CareerChannel extends LinkRef {
  kind: CareerChannelKind;
  note?: string;
}

export interface FundingRound {
  name: string;
  date: string;
  amount?: string;
  investors?: string;
  status: "已完成" | "据报道已完成" | "计划中";
  source: LinkRef;
  note?: string;
}

export interface FundingValuation {
  amount: string;
  date: string;
  basis: string;
  source: LinkRef;
  note?: string;
}

export type RecruitingStatus =
  | { state: "unverified"; note: string; source?: LinkRef }
  | { state: "merged"; note: string; source: LinkRef; successorTeamId: string };

export interface CareerProfile {
  channels: CareerChannel[];
  checkedAt: string;
  recruiting?: RecruitingStatus;
  funding?: FundingRound[];
  valuation?: FundingValuation;
  listing?: LinkRef;
}

export type EvalModality = "video" | "image" | "3d" | "interactive" | "multi";

export interface EvalSet {
  id: string;
  name: string;
  modality: EvalModality;
  /** 谁维护这套基准（原文，保留多人协作的完整表述） */
  maintainer: string;
  /** 落到具体团队，可点进团队页 */
  teamId?: string;
  purpose: string;
  size: string;
  metric: string;
  /** 拆开的指标项，列表页与详情页都用它 */
  metrics?: string[];
  baseline: string;
  updated: string;
  doc?: LinkRef | null;
  note?: string;
  verified?: Verification;
  /** 这条记录最近一次核对的时间（yy-mm-dd） */
  checkedAt?: string;
}

export const EVAL_MODALITY_META: Record<EvalModality, string> = {
  video: "视频",
  image: "图像",
  "3d": "3D",
  interactive: "交互世界",
  multi: "跨模态",
};

/** 目录条目：只回答「存在什么、能不能拿到、什么时候出的」，不含能力判断 */
export interface CatalogEntry {
  id: string;
  name: string;
  org: string;
  teamId: string;
  category: CategoryId;
  released: string;
  downloads: number | null;
  likes: number | null;
  license: string | null;
  repo: string | null;
  tags: string[];
  /** 技术架构/原理标签；不确定就留空 */
  arch?: ArchTag[];
  variants: number;
  /** 合并了哪些规格（尺寸/速度档/权重格式），保留可追溯 */
  variantNames?: string[];
  variantRepos?: string[];
  /** active = 在役；retired = 已停服下线（仍保留记录，避免「查不到就当没做过」） */
  status?: "active" | "retired";
  retiredAt?: string;
  retiredNote?: string;
  api?: string;
  pricePerSecond?: string;
  sources: LinkRef[];
  fetched: string;
  /** 对应的评估条目（主条目） */
  assessedId?: string;
  /** 一个目录条目可能对应多个评估条目（合并族后会出现） */
  assessedIds?: string[];
}

export type SourceStatus = "read" | "partial" | "pending";

/** 读过的材料台账：读过什么、读到什么程度、抽出了哪些事实 */
/** 信息推荐：值得听/看的播客、访谈、演讲 */
export interface Recommendation {
  id: string;
  kind: "播客" | "视频" | "文章";
  title: string;
  people: string[];
  show: string;
  lang: "中文" | "英文";
  minutes?: number;
  url: string;
  why: string;
  /** 这条推荐最近一次核对的时间（yy-mm-dd） */
  checkedAt?: string;
}

export interface SourceRef {
  id: string;
  url: string;
  title: string;
  kind: string;
  author?: string;
  published?: string;
  status: SourceStatus;
  readAt?: string;
  note?: string;
  extracted?: string[];
}

export const SOURCE_STATUS_META: Record<SourceStatus, string> = {
  read: "已读",
  partial: "部分读",
  pending: "待读",
};

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  blurb: string;
}

/** 侧栏顺序按需求固定，不跟数据里的出现顺序走 */
export const CATEGORIES: CategoryMeta[] = [
  {
    id: "video-gen",
    name: "视频生成",
    blurb: "提示词或参考图进、成片出；编辑类也归在这里，因为它们和生成共用同一套底座。",
  },
  {
    id: "image-gen",
    name: "图片生成",
    blurb: "文生图与图像编辑。头部已经收敛，剩下的是价格与专用化的差异。",
  },
  {
    id: "vision",
    name: "视觉理解",
    blurb: "看懂图、看懂屏幕、能动手。闭源前沿（Gemini / GPT / Claude / Muse）与开源小模型两条线并存。",
  },
  {
    id: "realtime",
    name: "实时视频生成",
    blurb: "输出跟随输入，可以边走边改。和一次性出片是两种形态，指标完全不同。",
  },
  {
    id: "three-d",
    name: "显式三维",
    blurb: "输出的是显式的空间表示——网格、体素、可探索场景，或恢复出来的几何与相机。资产生成与几何重建都归这里，区别只在产出是「能用的物件」还是「空间信息」。",
  },
  {
    id: "jepa",
    name: "潜空间预测",
    blurb: "输出的是隐表征而不是像素或几何：在表征空间里预测下一个状态，用「预测得对不对」而不是「像不像」来评价。JEPA 是这条路线的代表。",
  },
];

/** 品牌层：一级名与中文正名（§4.1）。title、字标、引用前缀都用这两个常量 */
export const BRAND_NAME = "YOYI";
export const BRAND_ZH = "多模态行业追踪";

export const EVIDENCE_META: Record<Evidence, string> = {
  "①": "第三方榜单可复核",
  "②": "厂商自评或自建 benchmark",
  "③": "无量化，只有 demo 或通稿",
};

export const VERIFY_META: Record<VerifyLevel, string> = {
  official: "官方发布",
  "third-party": "第三方榜单",
  vendor: "厂商/二手转述",
  internal: "内部材料",
  unverified: "待核实",
};

/** 站点覆盖范围：2025 年以来至今 */
export const WINDOW = { from: "25-01", to: "26-12-07", updated: "26-12-07" };
