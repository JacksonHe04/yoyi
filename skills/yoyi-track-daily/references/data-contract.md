# YOYI 数据契约

数据文件：`core/yoyi/src/data/`
- `models-unified.json` — 模型条目数组（唯一主表，目录字段已合并进来）
- `teams.json` — 机构
- `eval-sets.json` — 评测集
- `sources.json` — 信源

类型定义：`core/yoyi/src/types/index.ts`。**改字段先改这里**，再改数据。

## 条目字段

### 必有

| 字段 | 说明 |
|---|---|
| `id` | `<org-slug>--<model-slug>`，全小写，与 `teamId` 前缀一致 |
| `name` | 展示名，官方写法 |
| `org` | 官方主体（如 `google`、`OpenAI`、`alibaba`） |
| `teamId` | 必须存在于 `teams.json` |
| `category` | `video-gen` / `image-gen` / `vision` / `realtime` / `three-d` / `jepa` |
| `date` | `YY-MM-DD`，列表排序与读数日期都靠它 |
| `evidence` | 数组，元素 ∈ `"①" "②" "③"` |
| `headline` | 一句话，结论 + 关键数字，≤ 60 字 |
| `verdict` | 判断段，说清「它在哪个位置、为什么、别怎么引用」 |
| `specs` | `[{label, value}]`，建议含「能力指标」一行 |

### 常用可选

| 字段 | 说明 |
|---|---|
| `released` | 公布日；与 `date` 同源，除非文案里另说明「公布 vs 开放」 |
| `kind` | 仅 `"edit"`，表示归在视频生成下但属于编辑类 |
| `benchmarks` | 见下 |
| `note` | 口径提醒、未复核点、收录理由 |
| `availability` | `{weights, repo?, license?, downloads?, api?, price?, note?}` |
| `repo` / `downloads` / `likes` / `license` / `licenseLink` | 事实层，开源模型才填 |
| `tags` | 短标签，2–5 个 |
| `sources` | 抓取来源；`links` 是给读者点的外链 |
| `fetched` | 抓取日 `YYYY-MM-DD` |
| `baseline` / `assessed` | `assessed` 表示已做过能力判断 |
| `variants` / `variantNames` / `variantRepos` | 同族变体 |

`availability.weights` ∈ `open` / `closed` / `partial` / `unknown`。
`teams.json.kind` ∈ `大厂` / `创业` / `高校`；`region` ∈ `国内` / `国外`。

## benchmarks

两种形态，**二选一，不许混**：

```jsonc
// A. 有榜位
{"evalId": "aa-video-arena", "label": "AA 文生视频", "rank": 3, "total": 31,
 "score": "1160", "date": "26-11-04", "note": "26-11-04 读数"}

// B. 只有读数（没有可信的总数/名次）
{"label": "Chartography（厂商自评）", "metric": "Chartography",
 "value": "72.5%", "date": "26-10-28", "note": "同表 GPT-6 Astra 71.0%"}
```

- `rank` 与 `total` 必须同时出现；核不到总数就用 B。
- `score` 是 Elo 或分数；单位写进字符串。
- A 形态进「平均位次」排名，B 形态不进——所以**别为了让它上榜而编 `total`**。
- 榜单标签保持稳定：`AA 文生视频` / `AA 图生视频` / `AA 视频编辑` / `AA 图生视频（Silent）`。

## 证据分级

| 级 | 判据 | 能写什么 |
|---|---|---|
| ① | 第三方榜可复核（AA、LMArena、Roboflow、benchmark.ai、DesignArena） | 名次 / Elo，可直接引用 |
| ② | 厂商自评、自建 benchmark、官方发布表 | 数字必须标「厂商自评」，不写「第一」 |
| ③ | 只有 demo、通稿、无量化 | 只能写方向，不写分数 |

一条可以同时是 `["①","②"]`：第三方给了名次、厂商给了细项。

## 文案同步清单

改了 `benchmarks` 或读数，**同一提交里**检查：

1. `headline` 的名次/分数；
2. `verdict` 里的对比结论（差多少、超过谁、第几梯队）；
3. `specs` 的「能力指标」；
4. `tags` 里的名次标签（如 `AA 文生第 2（1169）`）；
5. `note` 里引用的旧读数。

## 视觉理解分类

`category: "vision"` 指「有视觉输入能力」，包含文本为主的多模态模型。
- 至少给一个可核验的视觉读数，或明确写「无视觉读数」并降到 ③。
- 闭源但未普遍开放的模型，`availability.note` 必须写开放范围。
- 不要用通用智力榜（AA Index）冒充视觉能力；两者要分开列，并在 `note` 里说明。

## 落盘格式

```python
open(path, "w", encoding="utf-8").write(
    json.dumps(data, ensure_ascii=False, indent=1)
)  # 无尾换行
```

顺序：追加在数组末尾即可，页面按 `date` 倒序展示（`src/App.tsx:143`）。
