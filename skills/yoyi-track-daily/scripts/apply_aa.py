#!/usr/bin/env python3
"""按 AA 三张视频榜 + 两张图像主榜，把读数写回 models-unified.json，并同步文案里的名次/Elo。

用法：
  python3 scripts/apply_aa.py --date 26-11-13            # 默认读 /tmp 下解析好的 TSV
  python3 scripts/apply_aa.py --date 26-11-13 --dry-run   # 只报告改动，不落盘

前置（见 SKILL.md 2.1）：
  ~/.local/bin/ego-browser nodejs < scripts/aa_boards.mjs > /tmp/yoyi-aa.txt 2>&1
  python3 scripts/aa_parse.py /tmp/yoyi-aa.txt > /tmp/yoyi-aa.tsv
  ~/.local/bin/ego-browser nodejs < scripts/aa_image_boards.mjs > /dev/null 2>&1
  python3 scripts/aa_image_parse.py /tmp/yoyi-aa-image-t2i.txt t2i > /tmp/yoyi-aa-image-t2i.tsv
  python3 scripts/aa_image_parse.py /tmp/yoyi-aa-image-edit.txt edit > /tmp/yoyi-aa-image-edit.tsv

只改：AA 榜行（rank/total/score/date/note）、`fetched`、以及 headline/verdict/specs/tags 里与旧读数
成对出现的名次与分数。厂商页、note 里的判断句不动——那部分仍需人眼。
total 取当日榜内行数（不是写死的常数），日期取 --date。
"""
import argparse
import csv
import json
import re
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent
sys.path.insert(0, str(SKILL))
from aa_diff import build_index, find_entry  # noqa: E402
from aa_tiers import is_tier_context  # noqa: E402

DATA = str(Path(__file__).resolve().parents[3] / "src/data/models-unified.json")
V_LABEL = {"t2v": "AA 文生视频", "i2v": "AA 图生视频", "edit": "AA 视频编辑"}
I_LABEL = {"t2i": "AA 文生图", "edit": "AA 图像编辑"}

# 榜名和条目名对不上、或同一条目在榜上有多档时，显式指定取哪一行
VIDEO_ROWS = {
    ("t2v", "Agnes Video 3.0 Preview"): "agnes--agnes-video-3-0-preview",
    ("t2v", "Kling 3.0 Omni 1080p (Pro)"): "kuaishou--kling-video-v3-0-omni",
    ("i2v", "Kling 3.0 Omni 1080p (Pro)"): "kuaishou--kling-video-v3-0-omni",
    ("edit", "Kling 3.0 Omni 1080p (Pro)"): "kuaishou--kling-video-v3-0-omni",
    ("t2v", "Kling 4.0"): "kuaishou--kling-4-0",
    ("i2v", "Kling 4.0"): "kuaishou--kling-4-0",
    ("t2v", "Kling 4.5 Preview"): "kuaishou--kling-4-5-preview",
    ("i2v", "Kling 4.5 Preview"): "kuaishou--kling-4-5-preview",
    ("t2v", "MAGI-2"): "sandai--magi-2",
    ("i2v", "MAGI-2"): "sandai--magi-2",
    ("t2v", "Kling 3.0 1080p (Pro)"): "kuaishou--kling-video-v3-0-pro",
    ("i2v", "Kling 3.0 1080p (Pro)"): "kuaishou--kling-video-v3-0-pro",
    ("t2v", "LTX-2.5 Pro"): "lightricks--ltx-2-5",
    ("i2v", "LTX-2.5 Pro"): "lightricks--ltx-2-5",
    ("t2v", "LTX-2.3 Pro"): "lightricks--ltx-2-3",
    ("i2v", "LTX-2.3 Pro"): "lightricks--ltx-2-3",
    ("i2v", "Vidu Q4 Preview"): "shengshu--vidu-q4",
    ("edit", "MiniMax H3 (768p)"): "minimax--h3",
    ("i2v", "Bach 1.0 Pro"): "videorebirth--bach-1-0-pro",
    ("edit", "Bach 1.0 Pro"): "videorebirth--bach-1-0-pro",
    ("t2v", "PixVerse V7"): "aishi--pixverse-v7",
    ("i2v", "PixVerse V7"): "aishi--pixverse-v7",
    ("t2v", "FLUX 3.1 (Quality)"): "bfl--flux-3-1-video",
    ("i2v", "FLUX 3.1 (Quality)"): "bfl--flux-3-1-video",
    ("edit", "FLUX 3.1 (Quality)"): "bfl--flux-3-1-video",
    ("i2v", "HiDream-O1-Video-1.1"): "hidream--hidream-o1-video-1-1",
    ("t2v", "Utopai X"): "utopai--x",
    ("i2v", "Utopai X"): "utopai--x",
    ("t2v", "Muse Video 2 (720p)"): "meta--muse-video-2",
    ("i2v", "Muse Video 2 (720p)"): "meta--muse-video-2",
    ("edit", "Muse Video 2 (720p)"): "meta--muse-video-2",
    ("t2v", "Dreamina Seedance 2.6"): "bytedance--seedance-2-6",
    ("i2v", "Dreamina Seedance 2.6"): "bytedance--seedance-2-6",
    ("edit", "Dreamina Seedance 2.6"): "bytedance--seedance-2-6",
}
VIDEO_NOTES = {
    # 只放与读数无关的口径说明；带数字的变体读数由 VARIANT_ROWS 每轮生成
}
# 同族其它档位：tier -> {board: 榜上行名}，用于在 note 里写清其它档读数
VARIANT_ROWS = {
    "lightricks--ltx-2-5": {"Fast": {"t2v": "LTX-2.5 Fast", "i2v": "LTX-2.5 Fast"}},
    "lightricks--ltx-2-3": {"Fast": {"t2v": "LTX-2.3 Fast", "i2v": "LTX-2.3 Fast"}},
    "google-deepmind--veo-3-1": {
        "Fast": {"t2v": "Veo 3.1 Fast", "i2v": "Veo 3.1 Fast"},
        "Lite": {"t2v": "Veo 3.1 Lite", "i2v": "Veo 3.1 Lite"},
    },
    "aishi--pixverse-v6": {"Max": {"t2v": "PixVerse V6 Max", "i2v": "PixVerse V6 Max"}},
    "bytedance--seedance-2-5": {"Flash": {"t2v": "Dreamina Seedance 2.5 Flash (720p)", "i2v": "Dreamina Seedance 2.5 Flash (720p)"}},
}

# 图像：id -> (文生图榜名, 编辑榜名)，None 表示该榜无行。变体必须精确到档位。
IMAGE_ROWS = {
    "bfl--flux-3-image-klein-comfy": ("FLUX 3 Image Klein", "FLUX 3 Image Klein"),
    "alibaba--z-image": ("Z-Image Turbo", None),
    "bfl--flux-2-klein": ("FLUX.2 [klein] 4B", "FLUX.2 [klein] 4B"),
    "alibaba--qwen-image-edit-2509": (None, "Qwen Image Edit Plus 2509"),
    "bfl--flux-2-dev": ("FLUX.2 [dev]", "FLUX.2 [dev]"),
    "bfl--flux-1-kontext-dev": (None, "FLUX.1 Kontext [dev]"),
    "alibaba--qwen-image": ("Qwen Image", None),
    "alibaba--qwen-image-edit-2511": (None, "Qwen Image Edit Plus 2511"),
    "alibaba--qwen-image-2-1": ("Qwen-Image-2.1", "Qwen-Image-2.1"),
    "alibaba--qwen-image-edit": (None, "Qwen Image Edit"),
    "alibaba--qwen-image-3-0": ("Qwen-Image-3.0", "Qwen-Image-3.0"),
    "alibaba--qwen-image-3-5": ("Qwen-Image-3.5", "Qwen-Image-3.5"),
    "tencent-hunyuan--hunyuanimage-3-0": (
        "HunyuanImage 3.0 Instruct",
        "HunyuanImage 3.0 Instruct",
    ),
    "krea--krea-3": (None, "Krea 3 (Ultra)"),
    "krea--krea-2": ("Krea 2 Large", None),
    "google-deepmind--nano-banana-3": ("Nano Banana 3", "Nano Banana 3"),
    "google-deepmind--nano-banana-2-1": ("Nano Banana 2.1", "Nano Banana 2.1"),
    "google-deepmind--nano-banana-2": (
        "Nano Banana 2 (Gemini 3.1 Flash Image)",
        "Nano Banana 2 (Gemini 3.1 Flash Image)",
    ),
    "google-deepmind--nano-banana-pro": (
        "Nano Banana Pro (Gemini 3 Pro Image)",
        "Nano Banana Pro (Gemini 3 Pro Image)",
    ),
    "bytedance--seedream-5-0-pro": ("Seedream 5.0 Pro", "Seedream 5.0 Pro"),
    "bytedance--seedream-5-5": ("Seedream 5.5", "Seedream 5.5"),
    "bytedance--seedream-4-5": ("Seedream 4.5", "Seedream 4.5"),
    "ideogram--4": ("Ideogram 4.0", None),
    "ideogram--4-5": ("Ideogram 4.5 (High)", "Ideogram 4.5 (High)"),
    "ideogram--4-6": ("Ideogram 4.6 (High)", "Ideogram 4.6 (High)"),
    "inclusionai--ming-image-0-2-design": ("Ming-Image-0.2-Design", None),
    "inclusionai--ming-image-0-1-design": ("Ming-Image-0.1-Design", None),
    "ideogram--3": ("Ideogram 3.0", None),
    "ideogram--p-image": ("P-Image", "P-Image-Edit"),
    "zhipu--glm-image": ("GLM-Image", "GLM-Image"),
    "baidu--ernie-image": ("ERNIE Image", None),
    "stepfun--step1x-edit": (None, "Step1X-Edit"),
    "stepfun--step-image-edit-2": (None, "Step Image Edit 2"),
    "gpt-image-25": ("GPT Image 2.5 Sunburst (max)", "GPT Image 2.5 Sunburst (max)"),
    "openai--gpt-image-2-6": ("GPT Image 2.6 Sunburst (max)", "GPT Image 2.6 Sunburst (max)"),
    "openai--gpt-image-2": ("GPT Image 2 (high)", "GPT Image 2 (high)"),
    "openai--gpt-image-1-5": ("GPT Image 1.5 (high)", "GPT Image 1.5 (high)"),
    "openai--gpt-image-1": ("GPT Image 1 (high)", "GPT Image 1 (high)"),
    "meituan--longcat-image": ("LongCat Image", "LongCat Image"),
    "xai--grok-imagine-image-2": ("Grok Imagine Image 2.0", "Grok Imagine Image 2.0"),
    "microsoft--mai-image-2-6": ("MAI-Image-2.6", "MAI-Image-2.6"),
    "microsoft--mai-image-2-7": ("MAI-Image-2.7", "MAI-Image-2.7"),
    "meta--muse-image": ("Muse Image", "Muse Image"),
    "meta--muse-image-2": ("Muse Image 2", "Muse Image 2"),
    "bria--fibo-2-0": ("Fibo 2.0", "Fibo 2.0"),
    "alibaba--wan-2-6-image": ("Wan 2.6 Image", "Wan 2.6 Image"),
    "alibaba--wan-2-7-image": ("Wan 2.7", "Wan 2.7"),
    "hidream--hidream-o1-image": ("HiDream-O1-Image", "HiDream-O1-Image"),
    "nvidia--cosmos3-super-t2i": ("Cosmos3-Super-Text2Image", None),
    "bytedance--dreamina-3-1": ("Dreamina 3.1", None),
    "luma--uni-1": ("Luma UNI 1", "Luma UNI 1"),
    "reve--reve-v1": (None, "Reve V1 (December)"),
    "kuaishou--kling-image-3-0-omni": ("Kling Image 3.0 Omni", "Kling Image 3.0 Omni"),
    "bytedance--seededit-3-0": (None, "SeedEdit 3.0"),
    "bytedance--bagel": ("Bagel", "Bagel"),
    "recraft--v4-1": ("Recraft V4.1 Utility Pro", None),
    "minimax--h3-image": ("H3-Image", "H3-Image"),
    "canva--craft": ("Canva Craft", None),
    "kuaishou--kling-image-4-0": ("Kling Image 4.0", "Kling Image 4.0"),
    "hidream--hidream-o1-image-1-5": ("HiDream-O1-Image-1.5", None),
    "tencent-hunyuan--hy-image-3-5-preview": (
        "HunyuanImage 3.5 (Preview)",
        "HunyuanImage 3.5 (Preview)",
    ),
    "bfl--flux-3-1-image": ("FLUX 3.1 Image (Quality)", "FLUX 3.1 Image (Quality)"),
    "bfl--flux-3-image": ("FLUX 3 Image", "FLUX 3 Image"),
    "baai--omnigen-2": ("OmniGen V2", "OmniGen V2"),
    "apple--adm-3-cloud-image": ("ADM 3 Cloud (Image)", "ADM 3 Cloud (Image)"),
}
IMAGE_NOTES = {
    "alibaba--qwen-image-2-1": "；Pro 档见榜上 Qwen-Image-2.1-Pro 行",
    "bytedance--seedream-5-0-pro": "；Lite 档见榜上 Seedream 5.0 Lite 行",
    "minimax--h3-image": "；Highspeed 档见榜上 H3-Image Highspeed 行",
    "microsoft--mai-image-2-7": "；Flash 档见榜上 MAI-Image-2.7-Flash 行",
    "recraft--v4-1": "；Utility / Flash 为同族其它档，读数见榜上对应行",
    "krea--krea-3": "；Fast 档见榜上 Krea 3 (Fast) 行",
    "gpt-image-25": "；Flare 档见榜上 GPT Image 2.5 Flare 行",
    "openai--gpt-image-2-6": "；Flare 档见榜上 GPT Image 2.6 Flare 行",
    "bfl--flux-3-1-image": "；Fast 档见榜上 FLUX 3.1 Image (Fast) 行",
    "bfl--flux-3-image": "；同族 Klein 档见榜上 FLUX 3 Image Klein 行",
}
ANCHOR = {"bfl--flux-2-dev"}

KW = {
    "t2v": r"(文生视频|文生|T2V)",
    "i2v": r"(图生视频|图生|I2V)",
    "edit": r"(视频编辑|编辑)",
    "t2i": r"(文生图|T2I)",
    "edit_img": r"(图像编辑|编辑)",
}


def read_tsv(path):
    """读解析后的 TSV；跳过以 # 开头的注释行（aa_image_parse 会写「# N rows」）。"""
    with open(path, encoding="utf-8") as f:
        return list(csv.DictReader([ln for ln in f if not ln.lstrip().startswith("#")],
                                   delimiter="\t"))


def keep_suffix(note):
    out = []
    for tok in (note or "").split("；"):
        t = tok.strip()
        if re.fullmatch(r"\d\d-\d\d-\d\d 读数", t):
            continue
        if re.fullmatch(r"[\d,]+ 票", t):
            continue
        if re.fullmatch(r"主榜 \d+ 个模型", t):
            continue
        if t in ("Fast", "Pro", "Lite", "Max"):
            continue
        # 变体档位读数每轮重新生成，旧值在这里丢弃，避免重复追加或残留旧数字
        if re.match(r"^(Pro|Fast|Lite|Max|Omni|Preview|Ultra|Turbo|Flare|Highspeed|Utility|Standard|Flash) 档", t):
            continue
        if re.match(r"^(Pro|Fast|Lite|Max) / (Pro|Fast|Lite|Max) 档见榜上", t):
            continue
        if re.match(r"^1000 为 AA 锚点", t):
            out.append(t)
            continue
        if t:
            out.append(t)
    return "".join("；" + t for t in out)


def patch_text(text, kw, orank, oelo, otot, nrank, nelo, ntot):
    """把文案里与旧读数成对出现的 (名次, 分数) 换成新值；返回 (text, 命中数)。"""
    if not isinstance(text, str):
        return text, 0
    n = 0

    def f0(m):
        nonlocal n
        if str(m.group(4)) == str(oelo) and int(m.group(2)) == orank:
            n += 1
            out = m.group(0)
            out = re.sub(r"第\s*" + str(orank) + r"(?!\d)", f"第 {nrank}", out, count=1)
            if m.group(3) and int(m.group(3)) == otot:
                out = out.replace(f"/{m.group(3)}", f"/{ntot}", 1)
            out = out.replace(str(oelo), str(nelo), 1)
            return out
        return m.group(0)

    text = re.sub(
        kw + r"(?:视频|图)?\s*第\s*(\d{1,2})(?:\s*/\s*(\d{2,3}))?\s*[（(]\s*(\d{3,4})",
        f0,
        text,
    )

    def f1(m):
        nonlocal n
        if str(m.group(2)) == str(oelo) and int(m.group(3)) == orank:
            n += 1
            total = ntot if (m.group(4) and int(m.group(4)) == otot) else m.group(4)
            return f"{m.group(1)} {nelo}（#{nrank}/{total}）"
        return m.group(0)

    text = re.sub(
        kw + r"\s*(\d{3,4})\s*[（(]#(\d+)/(\d+)[）)]", f1, text
    )

    def f2(m):
        nonlocal n
        if str(m.group(3)) == str(oelo) and int(m.group(2)) == orank:
            n += 1
            return f"{m.group(1)} #{nrank} {nelo}"
        return m.group(0)

    text = re.sub(kw + r"\s*#(\d+)\s*(\d{3,4})", f2, text)

    def f3(m):
        nonlocal n
        if str(m.group(2)) == str(oelo) and int(m.group(3)) == orank:
            n += 1
            return f"{m.group(1)} {nelo} 第 {nrank}"
        return m.group(0)

    text = re.sub(r"(Fast|Pro|Lite|Max)\s*(\d{3,4})\s*第\s*(\d+)", f3, text)

    def f5(m):
        nonlocal n
        # 档位 prose 交给 aa_tiers.py，这里替换会把同族其它档塌成主行的数
        if is_tier_context(text[max(0, m.start() - 48):m.start()]):
            return m.group(0)
        if int(m.group(3)) == orank and str(m.group(5)) == str(oelo):
            total = ntot if int(m.group(4)) == otot else m.group(4)
            n += 1
            close = m.group(6) or ""
            return f"{m.group('k')}{m.group(2)}#{nrank}/{total}（{nelo}{close}"
        return m.group(0)

    # specs 里常见的“#N/M（Elo）”写法（名次在前、分数在括号里）
    text = re.sub("(?P<k>" + kw.replace("(", "(?:") + r")([^；。]{0,10}?)#(\d{1,2})/(\d{2,3})[（(](\d{3,4})([）)])?", f5, text)

    def f4(m):
        nonlocal n
        if is_tier_context(text[max(0, m.start() - 48):m.start()]):
            return m.group(0)
        if int(m.group(4)) == otot:
            n += 1
            return f"{m.group('k')}{m.group(2)}#{nrank}/{ntot}"
        return m.group(0)

    # 只认同一句里紧跟在榜别关键词后的裸 #N/M，避免同模型另一张榜同 total 时被跨榜改写
    text = re.sub("(?P<k>" + kw.replace("(", "(?:") + r")([^；。]{0,24}?)#(\d{1,2})/(\d{2,3})", f4, text)
    return text, n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", required=True, help="读数日 YY-MM-DD")
    ap.add_argument("--data", default=DATA)
    ap.add_argument("--video", default="/tmp/yoyi-aa.tsv")
    ap.add_argument("--t2i", default="/tmp/yoyi-aa-image-t2i.tsv")
    ap.add_argument("--edit", default="/tmp/yoyi-aa-image-edit.tsv")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    read = a.date
    fetched = "20" + read

    data = json.load(open(a.data, encoding="utf-8"))
    byid = {m["id"]: m for m in data}
    changes = []

    vrows = read_tsv(a.video)
    vrows_by = {(r["board"], r["model"]): r for r in vrows}
    vtotal = {}
    for r in vrows:
        vtotal[r["board"]] = vtotal.get(r["board"], 0) + 1
    idx = build_index([m for m in data if m["category"] == "video-gen"])
    assign = {}
    for r in vrows:
        e = find_entry(r["model"], idx)
        if e:
            assign[(r["board"], e["id"])] = r
    for r in vrows:
        k = (r["board"], r["model"])
        if k in VIDEO_ROWS:
            # 显式映射优先于模糊匹配：同族多档时以它指定主档
            assign[(r["board"], VIDEO_ROWS[k])] = r
    for (b, mid), r in sorted(assign.items()):
        m = byid[mid]
        lab = V_LABEL[b]
        old, rest = None, []
        for bm in m.get("benchmarks") or []:
            if str(bm.get("label")) == lab and "silent" not in str(bm.get("label")).lower():
                old = bm
            else:
                rest.append(bm)
        row = {
            "evalId": "aa-video-arena",
            "label": lab,
            "rank": int(r["rank"]),
            "total": vtotal[b],
            "score": r["elo"],
            "date": read,
            "note": f"{read} 读数；{r['samples']} 票；主榜 {vtotal[b]} 个模型",
        }
        if old is not None:
            row["evalId"] = old.get("evalId") or row["evalId"]
            row["note"] += keep_suffix(old.get("note"))
        if mid in VIDEO_NOTES:
            row["note"] += VIDEO_NOTES[mid]
        for tier, names in VARIANT_ROWS.get(mid, {}).items():
            want = [f"{V_LABEL[b].replace('AA 文生视频', 'T2V').replace('AA 图生视频', 'I2V')} {vrows_by[(b, nm)]['elo']}"
                    for b, nm in names.items() if (b, nm) in vrows_by]
            if want:
                row["note"] += f"；{tier} 档 " + " / ".join(want)
        m["benchmarks"] = rest + [row]
        m["fetched"] = fetched
        if old is not None:
            changes.append((mid, b, int(old.get("rank") or 0), str(old.get("score")),
                            int(old.get("total") or 0), row["rank"], row["score"],
                            (old.get("rank") != row["rank"] or str(old.get("score")) != row["score"])))

    irows = {}
    for b, path in (("t2i", a.t2i), ("edit", a.edit)):
        for r in read_tsv(path):
            irows[(b, r["model"])] = r
    itotal = {"t2i": sum(1 for k in irows if k[0] == "t2i"),
              "edit": sum(1 for k in irows if k[0] == "edit")}
    for mid, names in IMAGE_ROWS.items():
        m = byid.get(mid)
        if not m:
            print("SKIP 未入库条目", mid)
            continue
        keep = [bm for bm in (m.get("benchmarks") or []) if bm.get("evalId") != "aa-image-arena"]
        newrows = []
        for b, name in (("t2i", names[0]), ("edit", names[1])):
            if not name:
                continue
            r = irows.get((b, name))
            if r is None:
                print("MISS 榜上无此行", mid, b, name)
                continue
            old = next((bm for bm in (m.get("benchmarks") or [])
                        if bm.get("evalId") == "aa-image-arena" and bm.get("label") == I_LABEL[b]), None)
            samples = str(r.get("samples") or "").strip()
            note = f"{read} 读数"
            if samples and samples != "-":
                try:
                    note += f"；{int(samples.replace(',', '')):,} 票"
                except ValueError:
                    pass
            if old is not None:
                note += keep_suffix(old.get("note"))
            if mid in ANCHOR:
                note += "；1000 为 AA 锚点常数，非实测"
            if mid in IMAGE_NOTES:
                note += IMAGE_NOTES[mid]
            newrows.append({"evalId": "aa-image-arena", "label": I_LABEL[b], "rank": int(r["rank"]),
                            "total": itotal[b], "score": r["elo"], "date": read, "note": note})
            changes.append((mid, b, int(old.get("rank") or 0) if old else None,
                            str(old.get("score")) if old else None,
                            int(old.get("total") or 0) if old else None,
                            int(r["rank"]), r["elo"],
                            (old is None) or (newrows[-1]["rank"] != int(old.get("rank") or 0))
                            or (str(r["elo"]) != str(old.get("score")))))
        m["benchmarks"] = keep + newrows
        m["fetched"] = fetched

    hit = 0
    left = []
    for mid, b, orank, oelo, otot, nrank, nelo, dirty in changes:
        if not dirty or orank is None:
            continue
        m = byid[mid]
        kw = KW[b]
        n = 0
        for field in ("headline", "verdict"):
            if isinstance(m.get(field), str):
                m[field], k = patch_text(m[field], kw, orank, oelo, otot, nrank, nelo, itotal.get(b) or vtotal.get(b))
                m[field] = m[field].replace("26-11-12", read).replace("26-11-11", read)
                n += k
        for sp in m.get("specs") or []:
            if isinstance(sp.get("value"), str):
                sp["value"], k = patch_text(sp["value"], kw, orank, oelo, otot, nrank, nelo,
                                            itotal.get(b) or vtotal.get(b))
                sp["value"] = sp["value"].replace("26-11-12", read).replace("26-11-11", read)
                n += k
        if isinstance(m.get("tags"), list):
            m["tags"] = [re.sub(kw + r"第\s*(\d+)",
                                lambda x: x.group(0).replace(x.group(2), str(nrank)) if int(x.group(2)) == orank else x.group(0),
                                t) for t in m["tags"]]
        hit += n
        if n == 0:
            left.append((mid, b, orank, oelo))

    print(f"videorows={len(assign)} imagerows={len(IMAGE_ROWS)} textfix={hit}")
    print(f"dirty {sum(1 for c in changes if c[-1])} / {len(changes)}")
    if left:
        print("未命中文案（需人眼）:")
        for x in left:
            print("  LEFT", *x)
    if a.dry_run:
        return
    open(a.data, "w", encoding="utf-8").write(json.dumps(data, ensure_ascii=False, indent=1))
    print("WRITTEN", len(data))


if __name__ == "__main__":
    main()
