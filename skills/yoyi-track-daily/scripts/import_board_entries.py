#!/usr/bin/env python3
"""把 AA 榜上缺失、且 2025 年以后发布的模型补进 models-unified.json。

与 apply_aa.py 的分工：那个脚本只刷新已有条目的读数，这个脚本新增条目（新增后记得补 apply_aa.py 的 IMAGE_ROWS 映射）。
条目文本只用榜面事实（名次 / Elo / 票数 / 价格 / 发布月），不写判断，assessed=false；
档位差异写进 note，族级只收一个代表条目（变体不单独建条目）。

前置：先跑 aa_image_boards.mjs + aa_image_parse.py，以及 aa_boards.mjs + aa_parse.py。
"""
import csv
from pathlib import Path
import json

ROOT = str(Path(__file__).resolve().parents[3])
DATA = f"{ROOT}/src/data/models-unified.json"
TEAMS = f"{ROOT}/src/data/teams.json"
READ_DATE = "26-11-06"

IMG_LINKS = [
    {"label": "AA 文生图榜", "url": "https://artificialanalysis.ai/image/leaderboard/text-to-image"},
    {"label": "AA 图像编辑榜", "url": "https://artificialanalysis.ai/image/leaderboard/editing"},
]
VID_LINKS = [
    {"label": "AA 文生视频榜", "url": "https://artificialanalysis.ai/video/leaderboard/text-to-video"},
    {"label": "AA 图生视频榜", "url": "https://artificialanalysis.ai/video/leaderboard/image-to-video"},
]

# (id, 展示名, org, teamId, 发布月, {board: 榜上名}, note)
IMAGE = [
    ("openai--gpt-image-2", "GPT Image 2", "OpenAI", "openai", "Apr 2026",
     {"t2i": "GPT Image 2 (high)", "edit": "GPT Image 2 (high)"}, ""),
    ("openai--gpt-image-1-5", "GPT Image 1.5", "OpenAI", "openai", "Dec 2025",
     {"t2i": "GPT Image 1.5 (high)", "edit": "GPT Image 1.5 (high)"}, ""),
    ("openai--gpt-image-1", "GPT Image 1", "OpenAI", "openai", "Apr 2025",
     {"t2i": "GPT Image 1 (high)", "edit": "GPT Image 1 (high)"},
     "Mini 支（Oct 2025）文生图 #71/106（937）、编辑 #64/77（936）；本条取 high 档。"),
    ("google-deepmind--nano-banana-2", "Nano Banana 2", "Google DeepMind", "google-deepmind", "Feb 2026",
     {"t2i": "Nano Banana 2 (Gemini 3.1 Flash Image)", "edit": "Nano Banana 2 (Gemini 3.1 Flash Image)"},
     "Lite 支（Jun 2026）文生图 #15/106（1109）、编辑 #35/77（1054）；本条取标准档。"),
    ("google-deepmind--nano-banana-pro", "Nano Banana Pro", "Google DeepMind", "google-deepmind", "Nov 2025",
     {"t2i": "Nano Banana Pro (Gemini 3 Pro Image)", "edit": "Nano Banana Pro (Gemini 3 Pro Image)"},
     "AA 把 Aug 2025 与 Nov 2025 两版记在同一行，发布月取 Nov 2025。"),
    ("xai--grok-imagine-image-2", "Grok Imagine Image 2.0", "xAI", "xai", "Aug 2026",
     {"t2i": "Grok Imagine Image 2.0", "edit": "Grok Imagine Image 2.0"},
     "初代 grok-imagine-image（May 2026）文生图 #34/106、编辑 #26/77；本条是 2.0。"),
    ("microsoft--mai-image-2-6", "MAI-Image 2.6", "Microsoft AI", "microsoft", "Aug 2026",
     {"t2i": "MAI-Image-2.6", "edit": "MAI-Image-2.6"},
     "2.5（Jun 2026）文生图 #11/106（1120）、编辑 #12/77（1124）；2.7 目前只有 Preview 且仅编辑榜 #2，未计入。"),
    ("meta--muse-image", "Muse Image", "Meta", "meta", "Jul 2026",
     {"t2i": "Muse Image", "edit": "Muse Image"}, ""),
    ("bria--fibo-2-0", "FIBO 2.0", "Bria", "bria", "Oct 2026",
     {"t2i": "Fibo 2.0", "edit": "Fibo 2.0"},
     "初代 FIBO（Oct/Nov 2025）文生图 #93/106、编辑 #67/77；FIBO Edit 为编辑档。"),
    ("krea--krea-2", "Krea 2", "Krea", "krea", "May 2026",
     {"t2i": "Krea 2 Large"},
     "Medium 支 #43/106（1014）、Medium Turbo 支 #36/106（1020）；编辑榜无 Krea 2 行（只有 Krea 3）。"),
    ("bytedance--seedream-4-5", "Seedream 4.5", "ByteDance", "bytedance", "Dec 2025",
     {"t2i": "Seedream 4.5", "edit": "Seedream 4.5"}, ""),
    ("alibaba--wan-2-6-image", "Wan 2.6 Image", "Alibaba", "alibaba", "Dec 2025",
     {"t2i": "Wan 2.6 Image", "edit": "Wan 2.6 Image"},
     "同族 Wan2.6 Text to Image 在文生图 #39/106（1020），本条取主行。"),
    ("alibaba--wan-2-7-image", "Wan 2.7 Image", "Alibaba", "alibaba", "Apr 2026",
     {"t2i": "Wan 2.7", "edit": "Wan 2.7"},
     "Pro 档文生图 #62/106（1005）、编辑 #36/77（1057）；本条取标准档。"),
    ("hidream--hidream-o1-image", "HiDream-O1 Image", "HiDream", "hidream", "May 2026",
     {"t2i": "HiDream-O1-Image", "edit": "HiDream-O1-Image"},
     "1.5 支文生图 #40/106（1018）；Dev 支 #102/106（605）、编辑 #72/77（941）；E1.1（Jul 2025）编辑 #76/77（779）。"),
    ("ideogram--p-image", "P-Image", "Ideogram", "ideogram", "Dec 2025",
     {"t2i": "P-Image", "edit": "P-Image-Edit"},
     "Ideogram 把 P-Image 分五档：High #48、Very High #51、Medium #64、Low #68、Very Low #81；本条取默认行。"),
    ("nvidia--cosmos3-super-t2i", "Cosmos3-Super-Text2Image", "NVIDIA", "nvidia", "May 2026",
     {"t2i": "Cosmos3-Super-Text2Image"},
     "另有 agentic 版 #50/106（1101）、4Step 版 #66/106（1057）；仅文生图榜。"),
    ("bytedance--dreamina-3-1", "Dreamina 3.1", "ByteDance", "bytedance", "Aug 2025",
     {"t2i": "Dreamina 3.1"}, "仅文生图榜，编辑榜无行。"),
    ("ideogram--3", "Ideogram 3.0", "Ideogram", "ideogram", "Mar 2025",
     {"t2i": "Ideogram 3.0"}, "已被同门 4.0 / 4.5 取代，保留作为代际参照。"),
    ("luma--uni-1", "Luma UNI 1", "Luma AI", "luma", "May 2026",
     {"t2i": "Luma UNI 1", "edit": "Luma UNI 1"},
     "Max 档文生图 #33/106（1006）、编辑 #25/77（1038）；本条取标准档。"),
    ("stepfun--step-image-edit-2", "Step Image Edit 2", "StepFun", "stepfun", "May 2026",
     {"edit": "Step Image Edit 2"}, "仅编辑榜。" ),
    ("reve--reve-v1", "Reve V1", "Reve", "reve", "Dec 2025",
     {"edit": "Reve V1 (December)"}, "仅编辑榜；AA 记 December 版。" ),
    ("kuaishou--kling-image-3-0-omni", "Kling Image 3.0 Omni", "Kuaishou", "kuaishou", "Feb 2026",
     {"t2i": "Kling Image 3.0 Omni", "edit": "Kling Image 3.0 Omni"},
     "Kling Image O1（Dec 2025）只在编辑榜 #62/77（945）。"),
    ("bytedance--seededit-3-0", "SeedEdit 3.0", "ByteDance", "bytedance", "Jun 2025",
     {"edit": "SeedEdit 3.0"}, "仅编辑榜。" ),
    ("bytedance--bagel", "Bagel", "ByteDance", "bytedance", "May 2025",
     {"t2i": "Bagel", "edit": "Bagel"},
     "两榜都在尾部（文生图 #106/106、编辑 #74/77），但票数 2,339 / 2,667，是真实读数不是空榜。"),
    ("ideogram--4-5", "Ideogram 4.5", "Ideogram", "ideogram", "Sep 2026",
     {"t2i": "Ideogram 4.5 (High)", "edit": "Ideogram 4.5 (High)"},
     "High 档；4.0 仍单列（本库有 Ideogram 4 条目）。"),
    ("recraft--v4-1", "Recraft V4.1", "Recraft", "recraft", "May 2026",
     {"t2i": "Recraft V4.1 Utility Pro"},
     "AA 只有 V4.1 三档：Utility #30/106（1028）、Utility Pro #38（1018，本条取此档）、Flash #70（951）。"),
]

VIDEO = [
    ("shengshu--vidu-q3-pro", "Vidu Q3 Pro", "Shengshu", "shengshu", "Jan 2026",
     {"t2v": "Vidu Q3 Pro", "i2v": "Vidu Q3 Pro"}, ""),
    ("shengshu--vidu-q3-turbo", "Vidu Q3 Turbo", "Shengshu", "shengshu", "Feb 2026",
     {"t2v": "Vidu Q3 Turbo", "i2v": "Vidu Q3 Turbo"}, "同门 Pro 档另有条目。" ),
]

NEW_TEAMS = [
    {"id": "bria", "name": "Bria", "nameEn": "Bria", "kind": "创业", "focus": ["图片生成"],
     "note": "FIBO 系列，强调可控性与结构化提示", "links": [{"label": "官网", "url": "https://bria.ai"}],
     "auto": True, "region": "国外"},
    {"id": "reve", "name": "Reve", "nameEn": "Reve", "kind": "创业", "focus": ["图片生成"],
     "note": "Reve V1，指令式图像编辑", "links": [], "auto": True, "region": "国外"},
]

MONTH = {"Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6,
         "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12}


def load(path):
    return [r for r in csv.DictReader(open(path), delimiter="\t")]


def month_of(s):
    mon, year = s.split()
    return f"{year[-2:]}-{MONTH[mon]:02d}"


LABELS = {"t2i": "AA 文生图", "edit": "AA 图像编辑", "t2v": "AA 文生视频", "i2v": "AA 图生视频"}


def build(cfg, rows, totals):
    mid, name, org, team, released, boards, note = cfg
    benches, parts, specs_parts = [], [], []
    price = None
    for board, model_name in boards.items():
        cand = [r for r in rows if r["board"] == board and r["model"] == model_name]
        if not cand:
            raise SystemExit(f"{mid}: 榜上找不到 {board} / {model_name}")
        r = cand[0]
        label = LABELS[board]
        samples = str(r.get("samples") or "").strip()
        samples_note = f"{READ_DATE} 读数"
        if samples and samples != "-":
            try:
                samples_note += f"；{int(samples.replace(',', '')):,} 票"
            except ValueError:
                pass
        benches.append({
            "evalId": "aa-image-arena" if board in ("t2i", "edit") else "aa-video-arena",
            "label": label,
            "rank": int(r["rank"]),
            "total": totals[board],
            "score": r["elo"],
            "date": READ_DATE,
            "note": samples_note,
        })
        parts.append(f"{label} {r['elo']}（#{r['rank']}/{totals[board]}）")
        specs_parts.append(f"{label} #{r['rank']}/{totals[board]}（{r['elo']}）")
        price = price or r.get("price")
    date = f"{month_of(released)}-01"
    headline = "、".join(parts)
    verdict = "AA 主榜读数条目：" + "、".join(parts) + "。能力判断与厂商口径待补，引用只作榜面事实。"
    specs = [{"label": "榜单", "value": "；".join(specs_parts)},
             {"label": "发布", "value": f"AA 记为 {released}"}]
    if price and price != "No API available":
        specs.append({"label": "价格", "value": price})
    entry = {
        "id": mid, "name": name, "org": org, "teamId": team,
        "category": "image-gen" if mid not in {c[0] for c in VIDEO} else "video-gen",
        "date": date, "released": date, "evidence": ["①"],
        "headline": headline, "verdict": verdict, "specs": specs,
        "benchmarks": benches,
        "links": IMG_LINKS if mid not in {c[0] for c in VIDEO} else VID_LINKS,
        "sources": [{"label": "Artificial Analysis", "url": (IMG_LINKS if mid not in {c[0] for c in VIDEO} else VID_LINKS)[0]["url"]}],
        "fetched": "2026-11-06", "assessed": False, "baseline": False, "kind": None,
        "availability": None, "tags": [],
    }
    if note:
        entry["note"] = note
    return entry


def main():
    img_rows = load("/tmp/yoyi-aa-image-t2i.tsv") + load("/tmp/yoyi-aa-image-edit.tsv")
    vid_rows = load("/tmp/yoyi-aa.tsv")
    data = json.load(open(DATA, encoding="utf-8"))
    have = {m["id"] for m in data}
    added = []
    for cfg in IMAGE:
        if cfg[0] in have:
            print("skip existing", cfg[0]); continue
        added.append(build(cfg, img_rows, {"t2i": 106, "edit": 77}))
    for cfg in VIDEO:
        if cfg[0] in have:
            print("skip existing", cfg[0]); continue
        added.append(build(cfg, vid_rows, {"t2v": 31, "i2v": 31}))
    teams = json.load(open(TEAMS, encoding="utf-8"))
    tids = {t["id"] for t in teams}
    for t in NEW_TEAMS:
        if t["id"] not in tids:
            teams.append(t); print("team +", t["id"])
    data.extend(added)
    open(DATA, "w", encoding="utf-8").write(json.dumps(data, ensure_ascii=False, indent=1))
    open(TEAMS, "w", encoding="utf-8").write(json.dumps(teams, ensure_ascii=False, indent=1))
    print(f"added {len(added)} entries; total {len(data)}")


if __name__ == "__main__":
    main()
