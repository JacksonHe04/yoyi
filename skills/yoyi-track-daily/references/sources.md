# 信源与抓取

## 第三方榜（证据 ①）

| 榜 | 地址 | 抓什么 |
|---|---|---|
| AA 文生视频 | `https://artificialanalysis.ai/video/leaderboard/text-to-video` | 名次、Elo、95% CI、参评数、samples、价格、发布月 |
| AA 图生视频 | `https://artificialanalysis.ai/video/leaderboard/image-to-video` | 同上 |
| AA 视频编辑 | `https://artificialanalysis.ai/video/leaderboard/video-editing` | 同上（当期 10 个） |
| AA 文生图 | `https://artificialanalysis.ai/image/leaderboard/text-to-image` | 名次、名次区间、Elo、票数、发布月、价格；当期 106 行 |
| AA 图像编辑 | `https://artificialanalysis.ai/image/leaderboard/editing` | 同上；当期 77 行 |
| AA MMMU-Pro | `https://artificialanalysis.ai/evaluations/mmmu-pro` | 没有表格，但图表里有数据：模型名在柱子的 `<title>`、分数是 `<text>`，按横坐标配对即得 1–27 名。用 `scripts/aa_mmmu_rows.mjs` 抓；分母是 AA 实测的 27 个，不是 302 个跟踪模型 |
| LMArena 视觉（镜像） | `https://aitntnews.com/arena/vision/` | 官方 `arena.ai` 被 Cloudflare 按 IP 拦，走镜像。表格 9 列：排名 / 名次区间 / 模型（含机构与许可） / Elo / 票数 / 精确分 / 方差 / 价格 / 上下文；当期 167 行。**各期是独立 URL**（`select#date-select` 的 option value 即路径，`./2026-10-19/` 就是该期），复核旧读数直接抓对应期。**最新期可能是残缺快照**：采用前先数零票行（正常期为 0 行）并抽查榜首的价格/上下文列；2026-11-06 期 167 行里 71 行零票、价格与上下文空掉，而 Elo 与置信区间和 10-19 期逐字相同，属沿用旧值，不可采用 |
| AA-3D | `https://artificialanalysis.ai/evaluations/aa-3d` | 有 24 行 Elo 表，但测的是「LLM 用 three.js 搭 3D 场景」，不是 3D 资产生成/几何重建，**不要并进 three-d** |
| AA 模型总表 | `https://artificialanalysis.ai/models` | 最新发布、Intelligence Index、价格、模态 |
| AA 单模型页 | `https://artificialanalysis.ai/models/<slug>` | 输入模态、上下文、指数、每任务成本 |
| AA 发布页 | `https://artificialanalysis.ai/models/releases/<slug>` | 同日发布的多个变体对比 |
| AA 中文 | 把域名后加 `/zh`，如 `/zh/models/releases/gemini-3-8-flash` | 读起来更快，数字同一套 |

**注意**：`/video/arena`、`/video/leaderboard/most-recent`、`/video/leaderboard/editing` 都是 404，只有上面三条是对的。
每条榜都分「有音频」和 `Silent` 两套，参评数不同（31/29/10 vs 81），**名次不能互换**。

图像侧：`/image/arena` 只是投票页，表格在 `/image/leaderboard/text-to-image` 与 `/image/leaderboard/editing`。
`total` 取榜内行数（当期 106 / 77）；`rank` 列旁边还有「名次区间」（如 `3-4`），并列是常态，引用写 rank 不写区间。
变体分行（`FLUX.2 [klein] 4B` vs `9B`、`Krea 3 (Ultra)` vs `(Fast)`、`HunyuanImage 3.0 Instruct` vs `(Tencent Cloud)`），**映射必须带档位**。

## 官方页（证据 ②）

| 厂商 | 地址 | 备注 |
|---|---|---|
| Google DeepMind | `https://deepmind.google/models/gemini/` | 主表（Gemini 4 Carbon / Argon 对照）；分页 `models/gemini/flash/` |
| OpenAI | `https://openai.com/index/` | 发布页按 slug |
| Anthropic | `https://www.anthropic.com/news` | |
| xAI | `https://x.ai/news` | |
| Kimi / 月之暗面 | `https://moonshotai.github.io/` | |
| 智谱 | `https://z.ai/blog` | |
| Qwen | `https://qwen.ai/blog` | |
| StepFun | `https://stepfun.com/` | |
| 字节 Seed | `https://seed.bytedance.com/` | |
| MiniMax | `https://www.minimax.io/news` | |
| Meta | `https://ai.meta.com/blog/` | |
| 开源权重 | `https://huggingface.co/<org>/<repo>` | 下载/点赞/许可/权重文件 |

DeepMind 的 `models/gemini/carbon/`、`models/gemini/argon/` 这类子路径不存在；信息都在 `models/gemini/` 主表与对应博客里。

## 抓取方式

- **公网页面**：`ego-browser`（`~/.local/bin/ego-browser nodejs < script.mjs`）。URL 必须内联，环境变量不会转发；`taskSpace("WEG")` 要 `await`；每个自建 page 在 `finally` 里 `page.close()`。
- **内网页面**：不要用 WebFetch（必失败）。走本地 CLI 或浏览器登录态。
- **WebSearch** 用来发现线索和交叉核对，不直接当证据；引用时给一手链接。
- 页面是 JS 渲染的，等 7 秒再取 `document.body.innerText`；表格类先取 innerText 再解析，比抓 DOM 稳。

## 解析与比对

```bash
~/.local/bin/ego-browser nodejs < scripts/aa_boards.mjs > /tmp/yoyi-aa.txt 2>&1
python3 scripts/aa_parse.py /tmp/yoyi-aa.txt
```

`2>&1` 不能省：ego 把脚本的 `console.log` 转发到 stderr，只重定向 stdout 会拿到空文件。

输出 `board <TAB> rank <TAB> elo <TAB> samples <TAB> price <TAB> released <TAB> model`。
拿这份 TSV 跟 `models-unified.json` 里已有的 AA 行比对：**名次或 Elo 变了就是漂移，要刷新；榜上出现新名字就是候选新增。**

## 核验顺序（省时间）

1. 先看 AA 榜单的 `released` 与「NEW」区块 —— 新模型和漂移都在这里；
2. 再打开该模型的 AA 单模型页，拿模态/上下文/价格；
3. 最后回官方页拿厂商自评的视觉或领域数字，标 ②；
4. 开源模型补 HF 事实层。

## 已知的坑

- AA 的 1000 分是锚点常数（Kling 3.0 1080p Pro），不是实测。
- AA 的 `samples` 是投票数，不是参评模型数；`total` 看榜尾序号。
- 同名不同档（Pro / Fast / Lite / 768p）在榜上是不同行，映射时别合并。
- 有的模型只在 Silent 榜出现，主榜没有；反过来也成立。
- 厂商博客里的「第 1」几乎都限定在自家 benchmark，引用必须带口径。

## 周期性信息源（2026-11-18 定，团队 / 评测集 / 信息推荐用）

团队和评测集不允许只跟着模型新增被动更新；信息推荐不允许手工回忆。按下面的清单周期性扫：

| 源 | 入口 | 更新节奏 | 产出 |
|---|---|---|---|
| arXiv API | `https://export.arxiv.org/api/query?id_list=...`（按 ID 核验）/ `search_query=cat:cs.CV+OR+cat:cs.GR` | 每日 | 新模型、新 benchmark 的一手证据 |
| HF Daily Papers | `https://huggingface.co/api/daily_papers` | 每日 | 社区筛过的热点论文 → 信息推荐 |
| HF 模型趋势 | `https://huggingface.co/api/models?sort=trendingScore` | 每日 | 新开源权重 |
| GitHub 搜索 API | `https://api.github.com/search/repositories?q=<关键词>` | 每次入档 | 开源仓库的 createdAt / stars / 许可 |
| 各厂博客 | OpenAI / DeepMind / Meta AI / Mistral / Anthropic；国内 Qwen、Seed、混元、可灵、生数 | 每周 | 一手发布 |
| 播客 | 张小珺、硅谷101、十字路口、OnBoard!；英文 Latent Space、The Cognitive Revolution、No Priors | 每周 | 访谈类推荐 |
| 榜单 | Artificial Analysis、LMArena、VBench、DesignArena、WorldArena | 每两周 | 榜单变动与新增评测集 |

约定：
- arXiv 只核 `id_list` 拿标题/日期/作者，**不要整页抓摘要**，省上下文。
- 厂商页多为 JS 渲染，`curl + 去标签` 只拿到壳；需要正文时用 ego 或 WebFetch，一次只取结论段。
- 二手媒体（虎嗅/每经/新浪/搜狐）只能用来发现线索；官方没有任何发布物的，不建条目。
- 新增评测集时优先接 `teamId`；多方联合维护、没有单一团队的，`teamId` 留空并在 `note` 写清维护方。
