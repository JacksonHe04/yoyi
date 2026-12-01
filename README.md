# YOYI · 多模态行业追踪

多模态与生成式 AI 的行业追踪站。**纯静态、完全公开**：数据是 JSON，代码是 Vite + React + TS，产物是 `dist/`，没有后端、没有账号、没有埋点。

- 线上：<https://yoyi.inon.space/>
- 数据快照（机器可读）：<https://yoyi.inon.space/subscribe/latest.json>
- 订阅技能说明：<https://yoyi.inon.space/subscribe/yoyi-track.md>
- 更新：每日 02:00 自动跑一轮（抓取 → 核验 → 写数据 → 自检 → 构建 → 提交 → 部署）

本站只承载**行业追踪**。质检台、评估台、改写台那套工作台不在这里——它处理的是公司内部数据，是另一个站点。

## 内容

六个方向（`src/types/index.ts` 的 `CATEGORIES` 是唯一真源）：

| id | 方向 |
| --- | --- |
| `video-gen` | 视频生成（含编辑类） |
| `image-gen` | 图片生成 |
| `vision` | 视觉理解 |
| `realtime` | 实时视频生成 / 世界模型 |
| `three-d` | 显式三维 |
| `jepa` | 潜空间预测 |

外加**团队**、**评测集**、**信息推荐**三类实体，各有列表页与详情页。评测集只放公开基准。

## 口径

每条模型结论都挂一个证据档位（`EVIDENCE_META`）：

- **①** 第三方榜单可复核
- **②** 厂商自评或自建 benchmark
- **③** 无量化，只有 demo 或通稿

配套的硬规矩：厂商自评和第三方实测分开记；权重拿不到就写拿不到；`availability` 说清现在拿不拿得到（API / 开源权重 / 仅演示）。取不到证据宁可留空，也不反推。

**数据只放 JSON，类型只在 `types/` 里定义**，页面不写死任何模型事实。

## 结构

```
src/
  types/index.ts        类型 + 分类 / 证据 / 权重元数据（唯一真源）；品牌常量 BRAND_NAME、BRAND_ZH 也在这里
  data/
    models-unified.json 线上数据唯一源：每个模型一条，证据、权重、规格、判断、官方链接、获取方式
    teams.json          团队：类型、方向、简介、官方链接、是否汇总项
    eval-sets.json      评测集：只放公开基准（用途、规模、指标、基线、出处）
    recommendations.json / sources.json / catalog.json / blocked.json
                        信息推荐 / 数据源清单 / 仓库目录归一化结果 / 抓不动的站点记录
    raw/                HF、OpenRouter、AIHOT 的原始抓取，保留 source 与抓取日期
    index.ts            加载 + 索引 + 派生（按分类、按团队、优先级、数据健康度）
  pages/                Overview / Models / ModelPage / Teams / Evals / Readings / About
    pageHeaders.tsx     各列表页在右栏的标题区
    trackRail.tsx       追踪首页右栏的概览
  components/           Rail（侧栏）、BottomNav（手机底栏）、ListControls、ModelList、atoms、Wordmark、TopBar、Breadcrumbs
  hooks/useList.ts      列表的搜索 / 排序 / 筛选逻辑，所有列表页共用
  router.ts             hash 路由，全部在 `#/track` 下；无前缀的老地址照样解析
  crumbs.ts             路由 → 页面名与所在区，`document.title` 与面包屑共用
scripts/                数据管线，见下节
track-runs/             每日更新的运行日志，一天一份
public/subscribe/       latest.json + 给 Agent 的订阅说明
redirects/              历史改名站的跳转 stub
```

## 脚本

都在仓库根跑（`python3 scripts/xxx.py`）。

| 脚本 | 作用 |
| --- | --- |
| `collect.py` | 从 HF / OpenRouter / AIHOT 取原始数据落 `src/data/raw/`，只取数不判断 |
| `build_catalog.py` | 把 `raw/` 归一化成 `catalog.json`，规则写在文件头，可复核 |
| `sync_teams.py` | 保证目录与模型里引用的每个团队在 `teams.json` 里都有记录 |
| `verify_hf.py` | 用 HuggingFace API 交叉核对带了 repo 的条目 |
| `apply_reports.py` | 把核验报告合并进 `src/data/*.json`，先 `--dry-run` 看改动 |
| `check_data.py` | 数据自检：把反复踩过的坑变成断言，`0` 才算过 |
| `make_feed.py` | 生成订阅快照 `public/subscribe/latest.json` |
| `build_brand_assets.py` | 由口径生成 `favicon-32.png` 与 `og.png`，改品牌只改这里 |

榜单读数（Artificial Analysis 视频三榜 + 图像两榜）的抓取与写回脚本在配套的 Agent 技能里，站内的 `scripts/` 只负责落到 `models-unified.json` 之后的归一化与校验。

## 每日更新

1. 抓榜单与官方发布物，逐条核验（拿不到证据的不进档）。
2. 写 `models-unified.json`，同步 `headline` / `verdict` / `specs`，推 `WINDOW` 与日期守卫。
3. `check_data.py` 必须 0 error，`pnpm build` 必须过。
4. 一次提交带上数据、`track-runs/<yy-mm-dd>.md` 运行日志与 `package.json` 的版本号。
5. `git push origin main` —— 这一步就是发布：Vercel 连了本仓，push 自动构建并上线 `https://yoyi.inon.space/`（`scripts/deploy.sh` 只是手动兜底）。
6. 线上验收：首页总数、读数日期、榜单首位与站点版本徽章。

失败就停在失败那一步，写进当天日志，不拿昨天的读数冒充今天。

## 版本号

`package.json` 的 `version` 是**唯一事实源**，构建时注入成 `__APP_VERSION__`，显示在侧栏字标右侧。不要在前端另写一份，也不要在文档里抄死当前值。

每次带数据改动的提交把补丁位 +1，让「站变了」这件事在页面上看得见。

## 本地开发

```bash
pnpm install
pnpm dev      # vite
pnpm build    # 产出 dist/
```

部署走 `.github/workflows/deploy.yml`，只在 `main` 上跑，产物是 `dist/`。
