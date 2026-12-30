#!/usr/bin/env python3
"""档位读数同步（第 4 个写回脚本）。

为什么需要它：`apply_aa.py` / `fix_stale_text.py` 只认条目在榜上的**主行**。而 §1.1 的粒度是「一族一条」，
同族的 Pro / Fast / Lite / Max / Turbo / Flash / Dev / Highspeed / Utility 等档位读数写在 `note`  prose 里。
这两个脚本按「参评总数」反查替换时，会把档位行也一起换成主行的数（26-12-03、26-12-04 连续两天踩到）。
所以：**档位 prose 一律由本脚本按当日 TSV 重写，另两个脚本遇到档位上下文必须跳过**（它们 import 这里的
`is_tier_context`）。

用法：
  python3 scripts/aa_tiers.py --date 26-12-04 [--dry-run]
  # 依赖当日 TSV：/tmp/yoyi-aa.tsv、/tmp/yoyi-aa-image-t2i.tsv、/tmp/yoyi-aa-image-edit.tsv

只改「同族 + 同档位」能对上榜面的那一段 `#R/T（S）`；对不上的**不动**，打一行 MISS 交人判断。
"""
from __future__ import annotations

import argparse
import csv
import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parents[3] / "src/data/models-unified.json"

# 当期分母 -> (TSV 里的 board 名, 榜标签)。分母每换季都会变（26-12-05 文生图 118→120、
# 图像编辑 87→89），所以它只当兜底：优先按句内榜别词认榜，分母一律取当日该榜的行数。
TOT = {
    "45": ("t2v", "AA 文生视频"),
    "46": ("i2v", "AA 图生视频"),
    "17": ("edit", "AA 视频编辑"),
    "118": ("t2i", "AA 文生图"),
    "120": ("t2i", "AA 文生图"),
    "87": ("t2i", "AA 文生图"),
    "88": ("t2i", "AA 文生图"),
    "62": ("imgedit", "AA 图像编辑"),
    "63": ("imgedit", "AA 图像编辑"),
    "89": ("imgedit", "AA 图像编辑"),
}

# 句内榜别词 -> board key（离匹配点最近的赢，且不得越过 、；。 这类子句边界）
BOARD_KW = [
    ("文生图", "t2i"),
    ("图像编辑", "imgedit"),
    ("文生视频", "t2v"),
    ("图生视频", "i2v"),
    ("视频编辑", "edit"),
]

# 档位词：出现在 `#R/T（S）` 前面就认定这句在说变体，不是主行。
# 另外认「<版本/档位名> + 支/档」这种中文写法（`1.5 支 #46/118（1020）`、`Dev 支 …`）：
# 26-12-05 它没有英文档位词，被 fix_stale_text 按条目的主行塌过一次。
TIER_WORDS = [
    "Ultra", "Highspeed", "Instant", "Quality", "Utility", "Preview", "Standard",
    "Omni", "Turbo", "Flash", "Large", "Medium", "Kontext", "Base", "Mini", "Lite",
    "Fast", "Pro", "Max", "Dev", "High", "Low", "Instruct", "Tencent Cloud",
    "4Step", "720p", "1080p", "Sunburst", "Flare", "Edit", "Image Edit",
]
TIER_RE = re.compile("(" + "|".join(re.escape(w) for w in TIER_WORDS) + r")", re.I)
CN_TIER_RE = re.compile(r"(?:\d+(?:\.\d+)?|[A-Za-z][A-Za-z0-9.\-]*)\s*[支档](?!持|付|援)")
CLAUSE = re.compile(r"(?P<ctx>[^；。，]{0,48}?)#(?P<r>\d{1,3})/(?P<t>\d{2,3})[（(](?P<s>\d{3,4})[）)]")

# 条目名与榜面族名对不上时的别名（左边是条目 id 的关键词，右边是榜面上的族名前缀）
FAMILY_ALIAS = {
    "alibaba--wan-2-7-image": ["wan 2.7"],
    "alibaba--wan-2-6-image": ["wan 2.6"],
    "minimax--h3-image": ["h3-image"],
    "microsoft--mai-image-2-7": ["mai-image-2.7"],
    # MAI-2.6 的 note 故意引用上一代 2.5 的三行；不给它 2.5 别名，
    # 否则「Flash 档」会在 2.5-Flash 与 2.6-Flash 之间乱挑，把对的改成错的。
    "microsoft--mai-image-2-6": ["mai-image-2.6"],
    "hidream--hidream-o1-image": ["hidream-o1-image", "hidream-o1-edit"],
    "hidream--hidream-o1-image-1-5": ["hidream-o1-image-1.5"],
    "bytedance--seedance-2-5": ["seedance 2.5"],
    "aishi--pixverse-v6": ["pixverse v6"],
    "google-deepmind--nano-banana-2": ["nano banana 2"],
    "openai--gpt-image-1": ["gpt image 1"],
    "recraft--v4-1": ["recraft v4.1"],
    "krea--krea-2": ["krea 2"],
    "krea--krea-3": ["krea 3"],
    "alibaba--qwen-image-2-1": ["qwen-image-2.1"],
    "tencent-hunyuan--hy-image-3-5-preview": ["hunyuanimage 3.5"],
    "tencent-hunyuan--hunyuanimage-3-0": ["hunyuanimage 3.0"],
    "alibaba--qwen-image-3-0": ["qwen-image-3.0"],
    "lightricks--ltx-2-5": ["ltx-2.5"],
    "lightricks--ltx-2-3": ["ltx-2.3"],
    "google-deepmind--veo-3-1": ["veo 3.1"],
}


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def is_tier_context(ctx: str) -> bool:
    """这段 `#R/T（S）` 之前是否出现档位词（含「X 档」「X 支」「…Pro 行」这类写法）。"""
    return bool(ctx) and bool(TIER_RE.search(ctx) or CN_TIER_RE.search(ctx))


def load_rows(video: str, t2i: str, edit: str):
    boards: dict[str, list[dict]] = {b[0]: [] for b in TOT.values()}
    for path, keys in ((video, ("t2v", "i2v", "edit")), (t2i, ("t2i",)), (edit, ("imgedit",))):
        p = Path(path)
        if not p.exists():
            continue
        for r in csv.DictReader([l for l in p.read_text(encoding="utf-8").splitlines() if not l.lstrip().startswith("#")], delimiter="\t"):
            if r.get("board") in ("edit",) and "imgedit" in keys:
                r = {**r, "board": "imgedit"}
            if r.get("board") in keys:
                boards[r["board"]].append(r)
    return boards


def families(entry_id: str, name: str) -> list[str]:
    # 只用完整族名 + 别名。曾经把族名拆成单词（"image"、"video"）当候选，
    # 结果 "Nano Banana Pro (Gemini 3 Pro Image)" 冒充了 Qwen-Image-2.1 的 Pro 行。
    out = [norm(name)]
    for kw, alias in FAMILY_ALIAS.items():
        if entry_id.startswith(kw):
            out = [norm(a) for a in alias] + out
    return out


def find_row(rows, fams, tier, ctx="", entry_version=""):
    """同族且含该档位词的行。跨代档位（2.5 与 2.6 同榜分行）必须靠小版本号区分：
    句子里写了 2.5 就只认 2.5 的行；没写就优先本条目那一代，避免把 2.5-Flash 写成 2.6-Flash。"""
    vers = re.findall(r"\d+\.\d+", ctx or "")
    hits = []
    for r in rows:
        nm = norm(r["model"])
        if not any(f and f in nm for f in fams):
            continue
        if tier.lower() not in nm:
            continue
        if vers and not any(v.replace(".", " ") in nm or v in nm for v in vers):
            continue
        hits.append(r)
    # 多义就交给人工：跨代同档（2.5-Flash 与 2.6-Flash）一旦句子没写版本号，
    # 任何自动挑选都可能把对的改成错的。
    return hits if len(hits) == 1 else []


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", required=True, help="本次读数日 YY-MM-DD")
    ap.add_argument("--data", default=str(DATA))
    ap.add_argument("--video", default="/tmp/yoyi-aa.tsv")
    ap.add_argument("--t2i", default="/tmp/yoyi-aa-image-t2i.tsv")
    ap.add_argument("--edit", default="/tmp/yoyi-aa-image-edit.tsv")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    boards = load_rows(a.video, a.t2i, a.edit)
    data = json.load(open(a.data, encoding="utf-8"))
    fixed, miss, entries = 0, 0, 0

    for m in data:
        fams = families(m["id"], m.get("name", ""))
        entry_ver = (re.findall(r"\d+\.\d+", str(m.get("name", ""))) or [""])[0]
        before = json.dumps(m, ensure_ascii=False)
        for field in ("headline", "verdict", "note"):
            txt = m.get(field)
            if not isinstance(txt, str) or "#" not in txt:
                continue

            def repl(mm):
                nonlocal fixed, miss
                ctx, r, t, s = mm.group("ctx"), mm.group("r"), mm.group("t"), mm.group("s")
                board_key = None
                best = -1
                for kw, key in BOARD_KW:
                    i = ctx.rfind(kw)
                    if i > best:
                        best, board_key = i, key
                if board_key is None:
                    board_key = TOT.get(t, (None, None))[0]
                if board_key is None:
                    return mm.group(0)
                rows = boards.get(board_key, [])
                if not is_tier_context(ctx):
                    return mm.group(0)
                tiers_found = TIER_RE.findall(ctx)
                if not tiers_found:  # 「1.5 支」「2.5 档」这类跨代引用没有英文档位词，交人判断
                    miss += 1
                    print(f"MISS {m['id']} {field}: 「{ctx[-14:]}」#{r}/{t}（{s}）句中无档位词")
                    return mm.group(0)
                tier = tiers_found[-1]
                total_now = len(rows) or int(t)
                hits = find_row(rows, fams, tier, ctx, entry_ver)
                if not hits:
                    miss += 1
                    cands = [x for x in rows if any(f in norm(x["model"]) for f in fams) and tier.lower() in norm(x["model"])]
                    print(f"MISS {m['id']} {field}: 「{tier}」#{r}/{t}（{s}）无唯一同族行；候选 " + (" / ".join(f"#{x['rank']}{x['elo']}{x['model']}" for x in cands[:3]) or "空"))
                    return mm.group(0)
                hit = hits[0]
                if (int(hit["rank"]), hit["elo"], int(total_now)) == (int(r), s, int(t)):
                    return mm.group(0)
                fixed += 1
                return f"{ctx}#{hit['rank']}/{total_now}（{hit['elo']}）"

            m[field] = CLAUSE.sub(repl, txt)
        if m.get("note") and f"{a.date} 读数" not in str(m["note"]) and "读数" in str(m["note"]):
            m["note"] = re.sub(r"\d\d-\d\d-\d\d 读数", f"{a.date} 读数", m["note"], count=0)
        if json.dumps(m, ensure_ascii=False) != before:
            entries += 1

    print(f"entries={entries} tier_fixed={fixed} miss={miss} 共 {len(data)} 条")
    if not a.dry_run:
        Path(a.data).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        print("WRITTEN", len(data))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
