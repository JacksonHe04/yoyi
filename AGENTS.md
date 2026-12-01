# yoyi-track

YOYI · 多模态行业追踪。一个**完全公开的纯静态站**：把多模态与生成式模型的行业读数按证据档位整理成可核对的档案，每天自动更新一次。

线上 <https://yoyi.inon.space/>，数据快照 `/subscribe/latest.json`。

## 这个仓库是什么

- 从百度那套 YOYI 站点里拆出来的**追踪侧**。工作台（质检台 / 评估台 / 改写台）不在这里，它处理公司内部数据，留在内网侧。
- 独立 repo、公开托管：源码、数据、每日运行日志全部可读。任何人可以核对一条结论的出处，或者把 `/subscribe/latest.json` 接进自己的定时任务做对比。

## 技术栈

- Vite 5 + React 18 + TypeScript，hash 路由，产物是静态 `dist/`
- Tailwind 4（`@tailwindcss/vite`）+ 品牌纸色体系（`src/styles.css` 的语义 token）
- 包管理 pnpm；运行时依赖只有 `react` / `react-dom` / `lucide-react`，图表用 `echarts`，导出用 `xlsx`

> 与 `sayless-coding` 的 Next.js 16 统一栈**不一致**，是从百度侧平移过来的存量代码。拆分当天以「能公开上线、数据不错」为先；真要并入统一栈是一次专门的重写，届时按 `sayless-coding` 的第 2–8 步重建，不要边跑数据管线边改框架。

## 数据即产品

- `src/data/models-unified.json` 是唯一的线上数据源，一个模型一条，字段含证据档位、权重口径、规格、判断、官方链接、获取方式。
- **页面不写死任何模型事实**；类型与分类只在 `src/types/index.ts` 定义一处。
- 证据三档：① 第三方榜单可复核 / ② 厂商自评或自建 benchmark / ③ 无量化只有 demo。拿不到就写拿不到，不自洽的数不反推。
- `*_local.json` 与 `blocked.json` 是本地/边界记录，`*_local.json` 已被 gitignore，永不进线上 bundle。

## 命令

```bash
pnpm install
pnpm dev                                     # 本地
python3 scripts/check_data.py                # 数据自检，必须 0 error
pnpm build                                   # 必须过
python3 scripts/make_feed.py                 # 重生成订阅快照
bash scripts/deploy.sh                       # 发布到 Vercel（需 VERCEL_TOKEN）
```

数据管线脚本与每日更新流程见 `README.md`。

## 目录

- `src/` 站点代码；`scripts/` 数据管线；`track-runs/` 每日运行日志（一天一份，失败也写）
- `public/subscribe/` 订阅快照与给 Agent 的说明；`redirects/` 历史改名站的跳转 stub
- `skills/` 项目技能真身，`.agents/skills` 与 `.claude/skills` 软链到它
- 过程文档放当前 Task 的 `docs/`（`.agents/tasks/yymmdd-slug/`），不放项目 `docs/`
- `_satellites/` 卫星文档，不进仓库

## 更新与发布

每日 02:00 的定时任务跑完整链路：抓取 → 逐条核验 → 写数据 → 自检 → 构建 → 提交 → push。
发布是两步：`git push origin main` 留版本历史，`bash scripts/deploy.sh` 把站点发到 Vercel（首次会自动 link 名为 `yoyi` 的项目）。`.github/workflows/ci.yml` 只做校验（数据自检 + 构建），不负责上线。
部署需要环境变量 `VERCEL_TOKEN`。没有它照样提交代码，但在运行日志里写清「未发布」。域名 `yoyi.inon.space` 走的是「Vercel 托管 + Cloudflare 解析」：解析记录建在 Cloudflare 的 `inon.space` zone 上（实测解析到 Vercel edge 的 `76.76.21.164`），自定义域名绑在 Vercel 项目上；把域名从一个 Vercel 项目挪到另一个即可，Cloudflare 不必改。这两件事都不在 `deploy.sh` 里，也不每天重做。

提交遵循 `sayless-git`：全英文 `type(module)` + 要点列表 + `Co-Authored-By`，单次 diff 不超过 1000 行。
每次带数据改动的提交把 `package.json` 的补丁位 +1（`npm version patch --no-git-tag-version`），侧栏的版本徽章就是这条时间线。

## 红线

- 这是公开仓：**任何公司内部数据、内部域名、同事姓名、业务批次都不许进来**。提交前扫一遍 `git diff`，出现 `baidu-int` / `popo` / `如流` / 同事姓名就停手。
- 榜单读数没有当天来源，就不推进 `WINDOW` 与读数日期；宁可不更新。
- 不 force push `main`——历史即更新日志，「关于」页直接展示它。
