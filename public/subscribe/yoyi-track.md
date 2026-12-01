---
name: yoyi-track-daily
description: YOYI 多模态行业追踪的订阅与查询。拉取平台快照后可以：① 和上一次对比，报出新增模型/团队/评测集/推荐与读数变化；② 直接回答关于档案全量数据的问题，例如某个方向有哪些模型、某团队做过什么、某榜单现在的排序、某评测集量的是什么。用户说“YOYI 每日更新”“行业追踪今天有什么”“订阅多模态追踪”“查一下 YOYI 里的……”时使用。
---

# YOYI 多模态行业追踪 · 订阅与查询

平台：https://jacksonhe04.github.io/yoyi-track/
机器可读快照（全量）：https://jacksonhe04.github.io/yoyi-track/subscribe/latest.json
技能说明（给人看的 HTML 版）：https://jacksonhe04.github.io/yoyi-track/subscribe/yoyi-track.html

这是一个**只读**订阅：不写平台数据、不改平台上的任何记录。快照每天 02:00 之后由平台更新，
一次拉全量，之后既可以做「今天变了什么」，也可以做「档案里有什么」。

## 一、拉快照

```bash
curl -sSL --max-time 30 "https://jacksonhe04.github.io/yoyi-track/subscribe/latest.json" -o /tmp/yoyi-latest.json
```

整站挂在 UUAP 后面，裸 `curl` 会 302 到登录页。拿到 HTML 跳转页时改用带登录态的浏览器（本机 ego）：

```bash
~/.local/bin/ego-browser nodejs <<'JS' > /tmp/yoyi-latest.json 2>/dev/null
const task = await taskSpace("WEG");
const page = await task.newPage();
await page.goto("https://jacksonhe04.github.io/yoyi-track/subscribe/latest.json", { waitUntil: "domcontentloaded", timeout: 60000 });
console.log(await page.evaluate("document.body.innerText"));
await page.close();
JS
```

两种方式都失败就如实说“快照没取到”，不要编。内网地址不能用公网搜索或外部抓取工具。

## 二、快照里有什么（全量）

```
counts        { models, by_category{...}, teams, eval_sets, recommendations, open_weights }
freshness     { models_latest_date, models_latest_added, teams, eval_sets, recommendations }
models[]      id, name, org, category, date(发布日), added(入档日), headline,
              evidence(①第三方榜 / ②厂商自评 / ③官方发布物), tags,
              specs[{label,value}], benchmarks[{evalId?,label,rank?,total?,score?,metric?,value?,date,note?}],
              availability{weights,repo?,license?,api?,price?,note?}, note, url
teams[]       id, name, region, kind, focus[], note, links[], checkedAt
eval_sets[]   id, name, modality, maintainer, purpose, size, metric, metrics[], baseline, note, updated, checkedAt, url
recommendations[] id, title, kind, lang, show, people[], minutes, url, why, checkedAt
```

`category` 取值：`video-gen` 视频生成 · `image-gen` 图片生成 · `vision` 视觉理解 ·
`realtime` 实时视频生成 · `three-d` 显式三维 · `jepa` 潜空间预测。

`benchmarks` 有两种形态：有榜位的带 `rank/total/score`，只有读数的带 `metric/value`。
引用时保留 `date` 与「厂商自评」这类口径，别把两者混成一句话。

## 三、日常：今天变了什么

1. 读上一次快照（默认 `~/.yoyi-track/last.json`），没有就是第一次订阅。
2. 按 `id` 做 diff：
   - 新增模型 = 本次有、上次没有；`added` 是入档日，`date` 是发布日，补录的老模型两者会差很远。
   - 读数变化 = 同一 `id` 的 `headline` 或 `benchmarks` 变了。
   - 团队 / 评测集 / 推荐同理，看 `checkedAt`。
3. 摘要 5 行以内：总览 → 新增模型（最多 5 条，多的说“另有 N 条”）→ 读数变化（最多 3 条）→ 新增团队/评测集/推荐 → 异常（快照取不到、日期没推进）。
4. 覆盖保存：`mkdir -p ~/.yoyi-track && cp /tmp/yoyi-latest.json ~/.yoyi-track/last.json`

## 四、按需：查档案里的东西

不必每次全量读进上下文，用 `jq` 或 Python 取子集再回答：

```bash
# 视觉理解方向全部模型（按发布日期倒序）
jq -r '.models | map(select(.category=="vision")) | sort_by(.date) | reverse | .[] | "\(.date)  \(.name)  \(.org)"' /tmp/yoyi-latest.json

# 某个团队名下有哪些模型
jq -r '.models[] | select(.org|test("腾讯")) | "\(.name) · \(.category) · \(.date)"' /tmp/yoyi-latest.json

# 某个模型的全部榜单读数
jq '.models[] | select(.name=="Seedance 2.5") | {name, headline, benchmarks}' /tmp/yoyi-latest.json

# 某评测集量什么、谁维护
jq '.eval_sets[] | select(.name|test("Physics-IQ")) | {name, maintainer, metric, purpose}' /tmp/yoyi-latest.json

# 近 30 天入档的模型
jq -r '.models | map(select(.added >= "26-10-18")) | .[] | "\(.added)  \(.name)"' /tmp/yoyi-latest.json
```

回答这类问题时：
- 说明这是哪一天的快照（`generated_at`），读数另标 `benchmarks[].date`。
- 问「最新」时按 `date`；问「最近新增」时按 `added`，两者别混。
- 快照里没有的，就直说没有，不要用训练记忆补全。

## 五、停止条件

- 快照 404 或超时：只报“订阅源暂时取不到”，不要拿旧快照当今天的数据。
- 没有变化：回一句“今天没有新增或读数变化”，不要为了凑字数复述全量。
