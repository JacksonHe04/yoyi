---
name: yoyi-track-daily
description: YOYI Track（公开的多模态行业追踪站）的每日更新全流程：抓第三方榜单 → 逐条核验 → 写入 src/data/models-unified.json → 同步 headline/verdict/specs → 自检 → 分批 commit/push（push 即经 Vercel 自动构建上线）→ 线上验收 → 写运行日志。用户说"更新行业追踪""YOYI track 更新一下""把新模型补进追踪""榜单读数刷一下"，或每日 02:00 的定时任务触发时使用。也负责视觉理解分类的收录口径（有视觉输入就算，不限于视觉专模）。
---

# YOYI Track 每日更新

每天把这份公开数据集往前推一格：**新增发布 + 刷新读数 + 核验 + 发布上线**。全流程要能无人值守跑，所以每一步都有可回退的中间态和明确的停止条件。

站点根目录 `/Users/sandai/Sand/site/yoyi`（下称仓根，脚本都按自身位置推导它，不必 cd）。
线上 `https://yoyi.inon.space/`。发布只有一步：`git push origin main`——Vercel 项目 `yoyi` 连了本仓，push 即触发云端构建并上线，所以**本机不需要任何 Vercel 凭据**。`scripts/deploy.sh` 是手动兜底（只在改了域名绑定、或云端构建挂了需要立刻强发时，在有登录态的机器上跑）。仓里的 `.github/workflows/ci.yml` 只做数据自检与构建校验，不负责上线。

本仓是公开仓：任何内部数据、内部域名、同事姓名都不许进来（详见仓根 `AGENTS.md` 的红线）。

## 0. 铁律（违反就停）

1. **宁缺勿错**：核不到一手/第三方可复核来源的条目，不写。宁可当天少一条，也不让数据集出现假名次。
2. **证据分级不可混**：① 第三方榜可复核 ② 厂商自评/自建 benchmark ③ 只有 demo/通稿。同一段话里不许把 ② 说成 ①。
3. **改了数字就同步文案**：`benchmarks` 里的名次一变，`headline`、`verdict`、`specs` 里所有旧名次必须一起改。否则同一页自相矛盾，这是最容易漏的一步。
4. **没变化就不提交**：只写运行日志。
5. **不碰别人的改动**：`git status` 里不属于本流程的文件一律不加、不还原。
6. **提交前扫一遍**：`git diff --cached` 里出现内部域名、内部工具名、同事姓名，立刻停手。

## 0.1 上下文预算（定时任务必读）

- **禁止 `Read` 截图**（`/tmp/yoyi-*.png`）。一张图 ≈ 6 万 token，进来一次就逼出一次压缩；
  验收改用 ego 取 DOM 文本做断言（条目数、读数日期、目标条目是否可搜到）。
- **禁止整文件 `Read` `models-unified.json`**（已 346 条）。只允许这类摘要查询：
  ```bash
  python3 -c "import json;d=json.load(open('src/data/models-unified.json'));print(len(d))"
  python3 -c "import json;d=json.load(open('src/data/models-unified.json'));print([m['id'] for m in d if m['id'] in {'<候选1>','<候选2>'}])"
  ```
- **TSV 只打印差异**，不打印全表：用 `scripts/aa_diff.py`，它只输出 `NEW`（JSON 里没有）和 `DRIFT`（Elo 或名次变了）两类行，
  默认最多 40 行（脚本在本技能的 `scripts/` 下，路径自己推导，无需 `--json`）：
  ```bash
  S=skills/yoyi-track-daily/scripts
  python3 $S/aa_parse.py /tmp/yoyi-aa.txt > /tmp/yoyi-aa.tsv
  python3 $S/aa_diff.py /tmp/yoyi-aa.tsv
  ```
  `aa_diff.py` 按模型名归一化匹配 JSON 条目；`SAME` 行只在 `--all` 时出现（调试用）。Silent 榜不参与比对。
  它只做字面匹配，AA 改过名的行（`Kling 3.0 1080p (Pro)` ↔ `Kling Video v3.0 Pro`、`MiniMax H3 (768p)`）
  与 Fast/Lite/Turbo 这类变体都会报 `NEW`，必须人工确认是同一型号还是新增。
- **网页/搜索只取结论行**：AA 页面、厂商页先把 `innerText` 落到 `/tmp`，再用 `grep -E` 抓「模型名/日期/名次」，
  不要把整页粘进上下文。
- **ego-browser 合并成一次调用**：每次调用都会带回约 10k 字符的使用说明，三张榜 + 两个验收页写在同一个脚本里跑完。

## 0.2 定时任务（prompt 只有一句，细节全在本文件）

每天 02:00 的定时任务只说「执行 yoyi-track-daily 技能」。**不要指望 prompt 里带流程、口径或坑**，全部按本文件执行：

- 开工前读 `references/data-contract.md`（字段、枚举、证据分级）与 `references/sources.md`（榜单地址、抓取方式、已知坑）。
- 流程 = §2 逐节做完；红线 = §0；收尾 = §3 停止条件。
- 跑完按下面格式回报（**不超过 8 行**，不许贴 JSON、TSV、页面全文）：

  ```
  新增 3 条：<名称>（<日期>，证据 ②）；…
  刷新 5 条：<模型> T2V #3 → #4
  未收录：<线索>（核不到总数 / 只有 demo）
  发布：已 push <sha> / 未发布（原因）
  线上验收：通过 / 失败（断言项）
  ```

- 无事可做时也只回两行：「无新增无漂移；已写运行日志 YY-MM-DD」。

## 1. 视觉理解的收录口径

**判据是「有没有视觉输入能力」，不是「是不是视觉专模」。**

- 文本为主、但能吃图/视频/屏幕的多模态模型**全部算**：GPT 系列、Claude 系列、Gemini 系列、Grok、Kimi、GLM、Qwen、Step、Seed、Meta、MiniMax 等。
- 只有纯文本、没有图像输入的，不算。
- 收录时至少要有一种可核验的视觉读数（MMMU-Pro / CharXiv / Chartography / LVBench / OCRBench / 自建视觉评测），或明确写「无视觉读数」并把证据降到 ③。
- 覆盖检查：同一代里如果只收了开源小模型、没收藏闭源主力，视为本分类不完整，当次要补。

## 1.1 收录口径（2026-11-06 定）

- **范围**：发布月 ≥ 2025-01 的模型都要入档。**2026-11-18 起门槛再降**：不要求先上榜、也不要求读数齐全，
  只要存在**官方发布物**（官方博客 / 模型页 / 官方文档 / arXiv / GitHub / HF 模型卡）就收。
- **唯一不收**：只有二手媒体报道、官方没有任何发布物的传闻（「内部演示」「据悉将发」「即将上线」）。
  这类写进运行日志的「未收录」，等官方页出来再入档。
- **细节可以缺**：日期只到月就写 `YY-MM-01` 并在 `note` 写「月精度」；没有读数就不写 `benchmarks`，
  `evidence` 降为 `["③"]`，`note` 写「待下一轮核」——**后续每日任务的职责就是把欠账补上**，不是反复重新发现。
- **预览版**：有官方发布物就收，`note` 写明 preview / 开放范围（如 trusted-tester、waitlist），不要因此跳过。
- **粒度**：一族一条。变体（4B/9B、Ultra/Fast、Instruct/Tencent Cloud、max/high、Pro/Lite）不单独建条目，
  但必须在 `note` 里写清其它档位的读数；主行取榜上的默认/主档。
- **只收能对上号的**：榜单名对不上具体型号（如 `Kling 3.0 1080p (Pro)` ↔ `Kling Video v3.0 Pro`）时人工确认；
  确认不了就不建条目，写进运行日志的「未收录」。
- **机构**：org 不确定的不建条目；新机构要同时补 `teams.json`（kind ∈ 大厂/创业/高校，region ∈ 国内/国外）。
- **文本**：自动入档的条目 `assessed: false`，`verdict` 只写可核事实（官方口径要标「厂商自评」），不写判断；后续有人核过再改 true。

### 1.1.1 每个方向的最低覆盖义务（2026-11-18）

每次运行在「新增」之外，必须按方向做一次缺口检查，不能只追当天发布：

- **世界模型三方向**（realtime / three-d / jepa）：至少确认当期没有整代缺失；jepa 这类薄方向允许收录 arXiv
  一手模型（不需要产品化），但「方法 / 复现库」不入模型库。
- **团队**：不允许只靠新增模型被动带出。每次运行扫一遍当期发布方的机构名单，缺的机构直接补 `teams.json`，
  即使它还没有入档模型。
- **评测集**：每月至少扫一次新 benchmark（arXiv cs.CV / cs.GR 的 benchmark 类论文、Papers with Code 新榜），
  已饱和或被新版取代的旧榜在 `note` 里标注，不删除。
- **信息推荐**：按 `references/sources.md` 的固定信息源清单周期性挑选，不靠手工回忆。

## 1.2 排名口径（UI）

- 排名门槛 `MIN_BOARDS_FOR_RANK = 1`：有榜单成绩就进位次，单榜的波动用徽章的「N 榜」提示。
- **跨榜排序用百分位（rank/total），不用名次原值**：27 行榜的第 1 名和 167 行榜的第 1 名不是同一个量级，
  直接平均会把小榜放大、大榜压扁。徽章显示「前 X%」，详情页显示平均百分位。
- **只让主榜参与排序**（`isRankableBoard`，2026-11-18）：百分位只在「同一把尺」上成立，下面几类只作读数、不进排序——
  - `Silent` 榜（AA 图生视频 / 文生视频的无声池，81 行、含大量 2025 老模型）：和有声主榜不是同一批参评者。
    只有 Silent 读数的模型（如 Kling 2.5 Turbo、Grok Imagine Video）不再有名次徽章，`note` 里写清原因。
  - `A / B` 合并行（如 `AA 图生视频 / 文生视频`）：没有单一分母，百分位无意义。
  - `评测·子维度`（如 `StreamEval 世界生成·画质/连续性/指令跟随`）：只取 `·综合` 那一行，避免同一评测按维度重复计入。
  - DesignArena 只取总榜，子类（人物、风景）与总榜是同一批设计模型。
  新增榜单标签时先判断它属于主榜还是变体/子维度；拿不准就按「不参与排序」处理，并在日志里写明。
- **通用智力指数不参与视觉排名**：AA Intelligence Index 只能作 metric 记录，不能带 rank/total 混进 vision 的榜单表现。
  同理，跨锚点/跨站（LMArena vs AA）的 Elo 不许混在同一个 evalId 下平均。

## 2. 每次运行的顺序

### 2.0 读现状（只读）

```bash
cd /Users/sandai/Sand/site/yoyi
python3 - <<'EOF'
import json, collections
d=json.load(open('src/data/models-unified.json'))
print('entries', len(d))
for x in sorted(d, key=lambda m: m['date'])[-12:]:
    print(x['date'], x['category'], x['id'])
print(collections.Counter(x['category'] for x in d))
EOF
git log --oneline -3
git status --short
```

记下三个数：条目总数、各类目数量、最新 `date`。**这三个数就是本次的基线**，发布后要对得上。

接着跑覆盖审计（每个方向：证据①却无榜行、完全没有榜行、能进排名的条数）：

```bash
python3 - <<'EOF'
import json, collections
d=json.load(open('src/data/models-unified.json'))
def n(x): return len([b for b in (x.get('benchmarks') or []) if (b.get('rank') or 0)>0 and (b.get('total') or 0)>1])
for cat in ['video-gen','image-gen','vision','realtime','three-d','jepa']:
    ms=[m for m in d if m['category']==cat]
    c=collections.Counter(n(m) for m in ms)
    print(cat, len(ms), 'ranked', sum(v for k,v in c.items() if k), '| no-row', c[0])
EOF
```

**判据**：某方向「ranked / 总数」低于 1/3，就说明榜没有被完整收进来，按 2.1 重抓、按 1.1 补条目。

### 2.1 抓榜单

```bash
cd /Users/sandai/Sand/site/yoyi/skills/yoyi-track-daily
~/.local/bin/ego-browser nodejs < scripts/aa_boards.mjs > /tmp/yoyi-aa.txt 2>&1
python3 scripts/aa_parse.py /tmp/yoyi-aa.txt > /tmp/yoyi-aa.tsv
```

`aa_boards.mjs` 会依次打开 AA 的文生 / 图生 / 视频编辑三张榜，**每页等 7 秒再整页取 innerText**（首屏只渲染 21 行，不等就少一半）。

`/tmp/yoyi-aa.tsv` 的列：`board  rank  elo  samples  price  released  model`。**不要整表打印**，
回仓根跑 `python3 skills/yoyi-track-daily/scripts/aa_diff.py /tmp/yoyi-aa.tsv` 拿差异行（NEW / DRIFT）；只有需要核验某一行时才 `grep` 那一行。

图像侧另有两张主榜（`/image/arena` 是投票页，没有表格）：

```bash
~/.local/bin/ego-browser nodejs < scripts/aa_image_boards.mjs > /dev/null 2>&1
python3 scripts/aa_image_parse.py /tmp/yoyi-aa-image-t2i.txt t2i > /tmp/yoyi-aa-image-t2i.tsv
python3 scripts/aa_image_parse.py /tmp/yoyi-aa-image-edit.txt edit > /tmp/yoyi-aa-image-edit.tsv
```

视频与图像的读数写回统一走 **`scripts/apply_aa.py --date YY-MM-DD`**（先 `--dry-run` 看 dirty 行和未命中文案）：

- 条目映射在脚本顶部的 `VIDEO_ROWS` / `IMAGE_ROWS`，**新增条目必须同时补映射**，否则它的读数永远是旧的；
- `total` 取当日 TSV 的行数（不再写死 106/77 或 108/79），榜面行数变了自动跟上；
- **dry-run 报 `dirty 0 / N` 就当天天花板：五张榜零漂移时不要把读数日期往前推**。日期推进是「AA 重算了但数值没变」的
  假变更，读者看不出来，却会在 git diff 里刷掉几百行（26-12-06 三榜 39/41/12 与两榜 120/89 逐行相同，
  于是视频/图像读数一概不动，只改真正变了的那一类）。要留当天的复核事实，写进 `eval-sets.json` 的 baseline 一句即可。
- 脚本会把 headline / verdict / specs / tags 里成对出现的 (名次, 分数) 一起改掉，改完仍要对「文案里还剩的旧分数」做一遍断言（见 2.5）。
- ⚠ **apply_aa 会把同一段里出现的第二、第三组 (名次, 分数) 也按主行值替换**——凡 note/specs 里写了多个档位
  （Pro / Fast / Max / Lite / Turbo / Highspeed / Mini / Flash / 同族另一代），跑完这些档位读数会被压成主行的数。
  26-12-03 就一次性中招 11 个条目（Qwen-Image-2.1 的 Pro 与 Turbo 被写成同一组数、HiDream-O1-Image 的 1.5/Dev/编辑档全塌成本行数）。
  **所以 `apply_aa` 之后、`fix_stale_text` 之后，必须再跑一遍 2.5 的档位断言，并按当日 TSV 手工把每个档位写回。**

`apply_aa` 只认「名次与分数紧邻」的写法，`AA 文生图 #83/118（936），26-11-28 读数`、`Elo 1170（第 2/40）`
这类把参评总数也写进括号的形态它会漏（dry-run 里的 `LEFT` 只是其中一小部分）。所以**紧跟一步**：

```bash
python3 scripts/fix_stale_text.py --date YY-MM-DD --prev-date <上次刷新日> --dry-run   # 看 entries_changed
python3 scripts/fix_stale_text.py --date YY-MM-DD --prev-date <上次刷新日>
```

它按**小句里的榜别词**（文生图 / 图像编辑 / 文生视频 / 图生视频 / 视频编辑 / MMMU）反查当日榜行，
榜名只在小句开始前 14 字内才算数——小句以 `、；：，。（）` 切开，所以并列写两个榜的档位句必须各自带榜名；
找不到榜别词才退回按**参评总数**反查（`TOTAL2LABEL` 兜底，当期 39 文生视频 / 41 图生视频 / 12 视频编辑 / 120 文生图 / 89 图像编辑）。
输出统一用**当日行数**当分母，所以**换季不用手改分母**：26-12-05 图像两榜 118→120、87→89（增量就是当天入榜的 FLUX 3.1 两档），
`aa_tiers.py` 同规则改写档位句（`Pro 档`、`1.5 支`、`Dev 支` 这类中文档位也算档位上下文），分母同样落到当日行数。
改完再断言一遍：文案里的 `#R/T（S）` 必须与该条主行、或当日 TSV 的对应档位行一致。
**换季（行数变了）不用再手改旧分母**：`fix_stale_text` 与 `aa_tiers` 都按小句榜别词定位、把分母写成当日行数，
26-12-05 的 118→120、87→89 当天自动跟上（26-12-03 那 16 处 `/40` 靠人工补，是这两个脚本还按分母反查的年代留下的）。
剩下的历史快照引用（写成 `#R/108`、`#R/79` 并注明「26-11-11 读数」）是别档的当期记录，**不要**改成今天的数。

变体（4B / 9B、Ultra / Fast、Instruct / Tencent Cloud、max / high）在榜上分行，**按档位精确匹配**，不要合并。

### 2.1.1 档位 prose 由 `aa_tiers.py` 负责（26-12-04 起）

`apply_aa` / `fix_stale_text` 只认条目的**主行**。同族其它档位的读数写在 `note` prose 里，这两个脚本按「参评总数」反查替换时
会把档位句一起塌成主行的数（26-12-03、26-12-04 连续两天踩到，每次 20–40 处）。现在三步固定为：

```bash
python3 scripts/apply_aa.py --date YY-MM-DD            # 主行读数
python3 scripts/fix_stale_text.py --date YY-MM-DD --prev-date <上次刷新日>   # 文案残留（会打印 tier_skip）
python3 scripts/aa_tiers.py --date YY-MM-DD --dry-run  # 先看改哪几处
python3 scripts/aa_tiers.py --date YY-MM-DD
python3 scripts/advance_spec_dates.py --dry-run && python3 scripts/advance_spec_dates.py   # 规格表读数日期
```

- 两个老脚本已 import `aa_tiers.is_tier_context`：**`#R/T（S）` 前面 48 字里出现档位词就跳过**，不再碰档位句。
- `aa_tiers.py` 只在「同族 + 同档位」在当日 TSV 上**唯一命中**时才改写；命中多个（`Krea 2 Medium` 与 `Medium Turbo`、
  `Recraft V4.1 Utility` 与 `Utility Pro`）或跨代同档（MAI-2.6 条目里引用 2.5 的行）一律打 `MISS` 交给人。
  **MISS 不是失败**，是它拒绝猜；逐条看，写对的别乱改，然后确认第二次干跑 `tier_fixed=0`（幂等）。
- 新条目的族名与榜面族名对不上（`Hy Image 3.5 preview` ↔ `HunyuanImage 3.5 (Preview)`）要补 `FAMILY_ALIAS`，
  否则它会一直 MISS；别名只加到真的需要的那一代，别把 `image`、`video` 这种散词当族名（曾因此把 Nano Banana Pro 认成 Qwen 的 Pro 档）。


视觉方向有两张第三方榜：AA 的 MMMU-Pro（客观准确率，27 个模型）和 LMArena 视觉（盲测 Elo，167 个模型）。

LMArena 官方 `arena.ai` 被 Cloudflare 按 IP 拦截，走镜像 `https://aitntnews.com/arena/vision/`：
表格第一列前三行是奖牌 🥇🥈🥉（要映射成 1/2/3），模型单元格是「名称 + 机构 + 许可」，
同一模型的高低档分行（`(High)/(Max)/(xHigh)`）——**每个条目只取最好的一档，把档位写进 note**。
镜像页面有快照日期（如 2026-10-19），`date` 用快照日，`total` 用当期行数；note 必须写「镜像读数」。
**每期先跑体检脚本**再决定要不要刷新，别拿残缺快照覆盖旧读数：

```bash
~/.local/bin/ego-browser nodejs < scripts/lmarena_check.mjs > /tmp/yoyi-lma.json 2>&1
```

它只回一行：期次、行数、零票行数、价格列空行数、前三行摘要。**零票行 > 0 或价格列大量为空 → 当期不采用**，
在 eval-sets 的 `note` 里写「复核最新期为残缺快照」，读数继续沿用上一期。

MMMU-Pro 的数据在图表里（无表格）：

```bash
~/.local/bin/ego-browser nodejs < scripts/aa_mmmu_rows.mjs > /tmp/yoyi-mmmu.json 2>&1
```

它输出 `rank/name/score`（按分数降序，27 个模型）。**分母固定写 27**——这是 AA 实测的模型数，
不是它跟踪的 302 个；不能拿 27 当「全量视觉模型榜」对外说。厂商自报的 MMMU-Pro（不同 shot / harness）不能和它混。`total` 用 27、`label` 用「MMMU-Pro（AA 独立评测）」。

**这 27 行是滚动实测集，核对必须按榜名逐行认领，不能按 (rank, score) 配对**：分数只有整数百分比、同分一大片，
按位次配对会把新进榜的模型算成旧条目的成绩。26-12-06 实测：新进五行（MiniMax-M4 #22、Gemini 3.1 Pro Preview #18、
GLM-5.4 #25、Qwen4 35B A3B #26、Step 5 #27）、退出四行（Muse Spark Open、GPT-5.5、GPT-5.6 Terra、Qwen3.8 无后缀行），
于是上方两行只因为上面多了新行就各下移一位（DeepSeek 24→23、GPT-6 Luna 25→24，**分数一分没动**）。
退出的行**保留原读数并写明「当期榜面已无该行」**，不要为了整齐把今天的数写上去，也不要删。
26-12-07 复核：27 行名单与分数与 26-12-06 逐行相同，读数日期因此停在 26-12-06。

⚠ **AA 的评测页是懒加载，取数前必须先滚一遍**：26-12-07 直接 `innerText` 拿到 146 个 svg、柱体 `<title>` 为 0，
旧写法于是输出 `[]`——**看起来像「榜面没有数据」，其实是抓取失效**，这种空结果最危险，会被当成「今天没变化」写进日志。
`aa_mmmu_rows.mjs` 现在先分段滚动再取，且两条路径互校（柱体 title 配对 → 「N of M models」文本块切分，名字 N 行 + 分数 N 个），
两条都空才报 ERROR，并打印 `mode/rows/svgTitles` 供判断；跑它时**别只看行数，要看有没有 `OK mode=` 那行**。

### 2.2 找新增

按优先级：

1. AA 榜单里 `released` 落在最近 7 天、且 JSON 里没有的模型（这是最高产的一路）。
2. AA 模型页 `/models` 的最近发布列表（LLM/视觉），以及 `/models/releases/<slug>`。
3. 各厂官方模型页：DeepMind `models/gemini/`、OpenAI、Anthropic、xAI、Kimi、智谱、Qwen、StepFun、字节 Seed、MiniMax、Meta。**只认官方页或官方博客**，二手聚合站只用来发现线索。
4. 开源侧：HF 仓库的 `createdAt` / downloads / license（写进事实层）。
5. 视觉理解分类：按第 1 节的口径扫一遍，缺哪一代就补哪一代。

图像 / 视频的批量补录直接跑脚本（条目配置在脚本顶部的 `IMAGE` / `VIDEO` 列表）：

```bash
python3 skills/yoyi-track-daily/scripts/import_board_entries.py   # 追加条目，assessed=false；已存在的 id 会跳过
```

补完再跑一次 `apply_aa.py --date <当天>` 刷新已有条目，两个脚本不重叠：前者只新增，后者只刷新。

### 2.3 逐条核验（写之前）

每条必须能回答：

- **日期**：公布日 vs 全面开放日分开写；`released` 用公布日，`date` 与 `released` 一致，文案里写清开放进度。
- **名次**：榜名、第 N、共 M、Elo/分数、读数日期，五样齐全才写 `rank/total/score`；缺总数就只写 `metric/value`，别猜 M。
- **口径**：厂商自评的数字进 `specs`/`benchmarks` 时必须带「厂商自评」；同一模型不同榜的数字不许混在一句话里。
- **可用性**：闭源但只对部分人开放的（如某模型先给安全防御方），`availability.note` 必须写清，**不能因为 AA 有分数就写成「已可用」**。
- **没核到**：写进 `note` 并标 ③，或干脆不写。

### 2.4 写入

- `src/data/models-unified.json`：数组，追加在末尾即可（列表按 `date` 排序）。
- 字段与枚举见 `references/data-contract.md`；新机构要同时加到 `src/data/teams.json`（`kind` ∈ 大厂/创业/高校，`region` ∈ 国内/国外）。
- 落盘格式：`json.dumps(data, ensure_ascii=False, indent=1)`，**文件末尾不要换行**，否则整个文件都是假 diff。
- 新条目的 `fetched` 写运行当天（`YYYY-MM-DD`），`assessed: true`。

### 2.5 自检

```bash
cd /Users/sandai/Sand/site/yoyi
python3 scripts/check_data.py            # 必须 0 error；warning 要判断是不是本次引入的
corepack pnpm build 2>&1 | tail -n 25    # 必须成功（prebuild 会自动重跑自检与订阅快照）；成功时不要打印完整日志
```

`check_data.py` 里的 `_today` 卡在某个日期时，**当天有新条目就把它改成运行当天**，否则规则 L 会拦下未来日期。

检查三处一致性（这一步靠人眼，不靠脚本）：

1. 每条被改的模型，`headline` 里的名次 == `benchmarks` 里的名次；
2. `verdict` 里引用的对比数字（差多少 Elo、超过谁）与新读数自洽；
3. `specs` 的「能力指标」行与 `benchmarks` 同源。

第 2、3 条最容易因 apply_aa 的档位塌缩而失真，别只靠眼。落一个断言：取每条 `#R/T（S）` 形态，若 T 是当期五个分母之一
且该串前 26 字里没有档位词（Pro/Fast/Max/Lite/Turbo/Mini/Flash/Highspeed/Dev/Silent/档/支/行），它就必须等于该条主行——
不等才是真错。剩下的「档位词命中」项要逐条对当日 TSV 复核，因为塌缩正好伪装成合法档位注记。

两个口径细节：**检测档位上下文的窗口要取 `#R` 匹配起点往前**（约 44 字），取档位关键词自己的起点会把整段档位 prose 误报成主行不自洽（26-12-05 误报 7 条）；
「当期分母」集合要随换季更新（26-12-05 = {39, 41, 12, 120, 89}），漏了新分母等于整片档位句被当成主行误报。
**扫描式必须同时吃 `#R/T（S）` 和 `第 R/T（S）` 两种写法**：只写 `#` 那条口径，26-12-05 有 5 个条目 9 处旧分母从头到尾被当成干净（`aa_tiers` 报 MISS、手工又按 `#` 找），线上都发了才发现。

### 2.6 提交

- 按模块分批，**单次 diff < 1000 行**：读数刷新和新增条目分成两个 commit（JSON 用 indent=1，一个条目约 55 行）。
- 全英文 message：`type(module): summary` + `-` 列表 + `Co-Authored-By`（规范见 `skills/sayless-git`）。
- 只 `git add` 本流程改的文件。
- 有数据改动时把 `package.json` 补丁位 +1：`npm version patch --no-git-tag-version`，一起提交。

### 2.7 发布与验收

```bash
git push origin main              # 就这一步：Vercel 连了本仓，push 自动构建上线
```

没有 `deploy.sh` 这一步，也不需要本机有 Vercel 凭据。push 后 Vercel 会在 main 上起一个生产构建（实测 40–90 秒）。**判上线别只盯 commit 状态**：26-12-05 Vercel 既不回写 commit status（`commits/<sha>/statuses` 为空数组、`/status` 的 `contexts` 为 null），check-run 列表里也只有 Actions 那条 `build`，但站点其实已经发好了。所以最硬判据是**产物哈希对齐**：

```bash
curl -sL https://yoyi.inon.space/ | grep -o 'assets/data-[A-Za-z0-9._-]*\.js'   # 线上
ls dist/assets | grep '^data-'                                                 # 本地 corepack pnpm build 的产物
```

两者同名即说明线上跑的就是这次的数据（`curl` 首页带 `must-revalidate`，一般 1 分钟内翻）。再加 `gh run list -R JacksonHe04/yoyi --limit 1` 的 `completed success` 兜底。26-12-07 实测 Vercel 的 commit status **又回写了**（两枚 commit 都拿到 `pending → success`，`context=Vercel`），所以判据顺序是：先 `gh api commits/<sha>/statuses` 看 Vercel state（有就用它，最直观），再用产物哈希兜底确认（状态位可能被项目设置弄丢，哈希不会）。两者都对上就往下走；40 秒后哈希仍是旧的、或 CI 失败，按 §3 的停止条件处理：提交保留，日志写「已 push <sha>；线上未更新（Vercel 构建未完成）」，**不要**改走 `deploy.sh` 硬发——那台机器没有凭据，绕过去只会造成两个产物漂移。

`scripts/deploy.sh` 只在两种人手场景用：改了域名绑定/项目结构，或云端构建坏了需要立刻强发，且必须在有 vercel 登录态或 `VERCEL_TOKEN` 的机器上跑。

再等 CI workflow（约 40 秒）：

```bash
gh run list -R JacksonHe04/yoyi --limit 1     # gh 在 ~/.local/bin/gh
```

必须是 `completed success`。然后必须用浏览器验一次线上（固定 space，自建 page 用完 `page.close()`）：

- 首页：条目总数、读数日期、六个方向的数量与最近三条；
- `#/models/vision`：本次新增的条目能搜到、徽章（开源/闭源/待确认）正确；
- **详情页路由是 `#/model/<id>`（单数）**：写成 `#/models/<id>` 不会 404，而是安静退回方向列表页，
  名次/读数日期断言因此假失败（26-12-06 踩过，白跑一次 ego）；
- 用 `page.evaluate` 取 `innerText` 做断言（如「条目总数 346」「26-11-28」「某模型名」是否出现），
  **断言结果只打一行 PASS/FAIL，不要打印页面全文**；
- 截图存 `/tmp/yoyi-<日期>.png` 供人类查看，**不要 `Read` 这张图**；需要贴给用户看时只给文件路径。

### 2.8 写运行日志

`track-runs/YY-MM-DD.md`，一屏以内：

```md
# 2026-12-01

- 基线 → 结果：346 → 349 条（视觉 55 → 58）
- 新增：<名称>（<日期>，证据 ②，一句话）
- 刷新：<模型> T2V #3 1160 → #4 1155
- 未收录：<线索>（原因：核不到总数 / 只有 demo）
- 发布：已 push <sha>；Vercel 构建 completed；线上验收 OK
```

日志与数据一起提交（`docs(track-runs)`）。

## 3. 停止条件

- 自检报 error、构建失败 → **不提交不 push**，日志写清失败点。
- Vercel 构建失败或超时 → 先看 check-run 的日志链接定位（多是依赖或数据体积），修完重推一次；仍失败保留提交并写「线上未更新（Vercel 构建失败）」，不要改走 `deploy.sh` 或别的发布通道。
- CI workflow 失败 → 看 `gh run view --log-failed`，修完重推。
- 当天没有可核验的新增或漂移 → 只写日志，不动数据集。
- 涉及删除条目、改公开范围、改域名 → 停下来交给用户。

## 4. 常见坑

- AA 的真实路径是 `/video/leaderboard/{text-to-video,image-to-video,video-editing}`；`/arena`、`/most-recent` 都是 404。
- AA 榜单分「有音频」和「Silent」两套，参评总数不同（31/29/10 vs 81），**不能互相换算名次**。
- 1000 分在 AA 是锚点常数，不是实测 Elo，写的时候要注明。
- `ego-browser` 不转发环境变量，URL 必须内联在脚本里；`taskSpace()` 返回 Promise，要 `await`。
- `ego-browser` 把脚本的 `console.log` 转发到 **stderr**：`> /tmp/x.txt` 只会拿到空文件，必须 `> /tmp/x.txt 2>&1`。
- ego 的 page **没有 `setViewport`**，调用即抛错；验收截图用默认视口即可。
- LMArena 镜像的「最新期」可能是**残缺快照**，采用前必须验：数一下票数为 0 的行（正常期应为 0 行），并抽查榜首的价格/上下文列是否还在。2026-11-06 期就是 167 行里 71 行零票、价格与上下文列空掉，而 Elo 和置信区间与 10-19 期逐字相同（说明是沿用旧值，不是新测）——这种期一律不刷新。26-12-03 / 12-04 / 12-05 三次复核：最新期仍是 11-08（166 行、70 行零票、价格列 166 行全空），继续沿用 10-19。**体检只能跑仓内 `scripts/lmarena_check.mjs`**（按 `parseInt` 取票数）：镜像单元格写的是「0 票」不是「0」，临时用 `/^0$/` 会数到 0 行、把残缺期误判成可用（26-12-05 踩过）。
- `ego-browser nodejs` **只能把代码从 stdin 喂进去**（`ego-browser nodejs <<'JS' … JS`）。传文件路径会把路径当源码解析，
  报 `SyntaxError: Invalid regular expression flags`；同一个原因，**脚本里不要写带 flags 的正则字面量**（`/x/g`、`/x/i`），
  用 `new RegExp("…", "g")` 或纯字符串操作。`page` 没有 `wait()`，等就 `await new Promise(r => setTimeout(r, 1200))`。
- `advance_spec_dates.py`（26-12-04 起，紧跟 `aa_tiers` 跑）：把 `specs` / `evidence` / `verdict` 里的读数日期推进到当天，
  只在「句内每个 (#名次（分数） 都能对上该条目已核验的 benchmarks」时改日期，档位行与别的模型对照一律 SKIP。
  `apply_aa` 不看这些字段，所以没有它，规格表会常年挂着 `26-11-28` 这类过期读数日期（本轮清掉 23 处，SKIP 10 处留人判）。
- `export.arxiv.org` **必须走 https**：`http://` 在本机静默返回空，看起来像「查不到这篇论文」，害得误判 benchmark 不存在。
- **合并抓榜脚本里，AA 页面的 `innerText` 末尾没有换行**：`all += "=== i2v ===\n"` 会让标记粘在上一榜的最后一行里，
  `aa_parse.py` 的 `^=== (\w+) ===$` 只认第一个标记，结果三榜并成一榜（26-12-04 实跑：92 行全标 t2v）。
  拼接时统一 `all += "\n=== " + name + " ===\n"`；事后补救是 `re.sub(r'(=== (?:i2v|edit) ===)', r'\n\1', t)`。
- 图像榜 TSV 是 8 列（多一个 `range`），`aa_diff.py` 按视频 7 列解，会把档位行误报成 NEW/DRIFT。**图像侧别看 `aa_diff`**，
  用 `apply_aa --dry-run` 的 `dirty` 计数判断有没有漂移，档位另走 `aa_tiers.py`（同族 + 同档位唯一命中）。
- `curl … | python3 - <<'PY'` 拿不到数据：heredoc 会占掉 stdin，管道里的内容被丢掉。先 `curl -o /tmp/x.json`，再让脚本读文件。
- MMMU-Pro 榜面上同一个模型可能占两行（`Qwen3.8 Max` 与 `Qwen3.8 Max (0902)`）：那是同一评测的先后快照，
  只取无后缀行当主读数，另一行写进 `note`，**不要当成两个成绩相加**。
- LMArena 镜像的残缺期会「换名单不换票」：26-12-03 / 26-12-04 两次复核，11-08 期榜首已挂出 Claude Fable 5、Claude Opus 4.7、
  Qwen3.8-Max，但 166 行价格列整列为空、70 行零票——名字新不代表数据新，判据仍然是零票行与价格列。
- 镜像各期是**独立 URL**：`select#date-select` 的 option value 就是路径（`./` = 最新，`./2026-10-19/` = 该期）。要复核库内旧读数，直接抓对应期的 URL，比切下拉框稳。
- 站是 `base: "./"` 的纯静态产物，路由走 hash（`#/…`），不依赖服务端 rewrite；线上一切 404 先查 `dist/` 里的路径而不是本地 dev。
- `yoyi.inon.space` 的解析记录在 Cloudflare 上（CNAME → `cname.vercel-dns.com`，仅 DNS），域名绑在 Vercel 项目 `yoyi` 上，项目又连着本仓的 main——所以日常只有 push 这一个动作。换项目发布只要在 Vercel 侧挪域名，不必改 DNS。
- 视觉数字最容易串口径：MMMU-Pro 有 0-shot / 4-shot / Standard 10 之分，引用必须带口径。
- **写回脚本按分母反查 = 换季就安静失配**（26-12-05 修掉的根因）：老版本 `fix_stale_text` / `aa_tiers` 用文案里的参评总数反查榜行，118→120 之后旧分母对不上、于是什么都不改，`aa_diff` 又只看榜面看不见这类残留。现在两个脚本都按**小句榜别词**定位、把分母写成当日行数；跑完仍要扫一遍 `#R/(上期分母)` 确认清零。
- **档位并列句必须各自带榜名**（同因）：按整段字符串找榜名时 `…文生图 #12/120、…编辑 #11/87` 会把编辑档写成文生图行（MAI-2.6 曾因此被写错）。小句以 `、；。，（）` 切开，榜名只认小句前 14 字。
- `aa_tiers` 的 `MISS（榜上找不到该档）` 不是失败：多为跨代/跨家族引用（`Seedream 4.0 Turbo`、`GPT Image 1.5 High`），按设计不改历史快照；但 `1.5 支`、`Dev 支` 这类**中文档位**以前会被当主行误改，现已进 `CN_TIER_RE`。逐条对当日 TSV 复核，别默认它是噪声。
- **一条 bash 里不要嵌两个 heredoc**：`git commit -F - <<A … A` 之后再接 `<<B … B`，第二枚会拿到空 message 被 git 拒掉（26-12-07 连着踩两次，第二次差点漏推大仓指针）。要分两枚提交就分两次调用，或把 message 落成文件再 `-F 文件`。
- ego 一次调用可以开多个页面：26-12-05 把六页（三张视频榜、两张图像榜、MMMU）合成一次 `nodejs` 调用、约 40 秒跑完，比逐页调用省一半以上开销。跨页拼接标记要独占一行（`"\n=== name ===\n"`），`split("===")[0]` 才取得干净。
- **图像 TSV 末尾有一行 `# N rows` 计数注释**（`aa_image_parse.py` 自己写的）：`wc -l` 会把它算进行数，26-12-07 因此误判「121 / 90 行、比昨天多一行」，白查一轮。**行数看这行注释，不看 wc -l**；视频 TSV 没有这行。
- **五榜全零漂移不等于无事可做**：§2.2 的第 2~5 路（AA `/models`、厂商官方页、HF 权重、方向覆盖扫）是独立于榜面的发现面。26-12-07 就是这样抓到商汤 U1 图像线**整条漏收**——它不在任何 AA 榜上，所以 `aa_diff` 与 `apply_aa` 永远不会报它。
- 榜上无行的模型按 §1.1 可以只凭官方发布物入档，但**必须把「AA 榜当期无该模型行、不进位次排序」写进 headline/verdict**，别留空 `benchmarks` 让人以为后面会补数；厂商自评分数（如 U1.6 的「美感较 U1.5 +10%」）一律标 ② 并注明自评。
- 「有官网产品页但没有日期、没有权重」不算可入档的发布物：26-12-07 的 Kandinsky 6.5 Video / Image 就是这种——`kandinskylab.ai` 首页挂着当期产品名，HF 搜 `Kandinsky-6.5` 返回 0 个仓库，组织下只有超分与量化线 → 记进「未收录」并写明要先定日期，不建条目、不建机构。
