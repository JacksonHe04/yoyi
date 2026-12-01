#!/usr/bin/env python3
"""把 AA TSV 与 models-unified.json 比对，只打印「新增」和「同榜读数漂移」。

用法：
  python3 scripts/aa_diff.py /tmp/yoyi-aa.tsv [--json <path>] [--max 40] [--all]

输出（每行一条，默认最多 --max 行）：
  NEW    board  rank  elo  released  model      # JSON 里找不到对应条目，候选新增
  DRIFT  board  id  old_elo  new_elo  model     # 同一张榜、同一模型，Elo 变了

匹配口径：
  - 榜：board(t2v/i2v/edit) ↔ benchmark.label(文生视频/图生视频/视频编辑)
  - 模型：名称归一化后做「互相包含」匹配，取最长的候选（AA 的 "Dreamina Seedance 2.5" ↔ JSON 的 "Seedance 2.5"）
  - 只在同榜内比 Elo 和名次，避免拿图生分数去比文生分数
  - Silent 榜（参评数不同）一律排除，否则 i2v 会取到 Silent 的 Elo 造出假 DRIFT
  - 分辨率/清晰度词（1080p / 768p / 4K …）不算型号差异；但 aa_diff 只做字面匹配，
    AA 改过名的行（"Kling 3.0 1080p (Pro)" ↔ "Kling Video v3.0 Pro"、"MiniMax H3 (768p)"）
    仍会报 NEW，需要人眼确认是不是同一型号

目的：无人值守运行时，上下文里只出现「需要行动的差异行」，不是整张榜。
"""
import argparse
from pathlib import Path


def repo_root() -> Path:
    """<repo>/skills/yoyi-track-daily/scripts -> <repo>"""
    return Path(__file__).resolve().parents[3]
import json
import re
import sys

BOARD_LABEL = {
    "t2v": "文生视频",
    "i2v": "图生视频",
    "edit": "视频编辑",
    "img": "图像",
}


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", (s or "").lower())


def toks(s: str):
    return [t for t in re.split(r"[^a-z0-9]+", (s or "").lower()) if t]


# 这些词代表「另一个型号」，不能当作厂商前缀忽略
VARIANT_TOKENS = {
    "fast", "lite", "pro", "max", "turbo", "mini", "flash", "plus", "ultra",
    "omni", "edit", "vision", "thinking", "preview", "exp",
}

# 分辨率/清晰度档不是另一个型号，比较时直接忽略
RESOLUTION_TOKENS = {"720p", "768p", "1080p", "2k", "4k", "hd"}


def num(v):
    try:
        return float(str(v).replace(",", ""))
    except (TypeError, ValueError):
        return None


def build_index(entries):
    idx = {}
    for m in entries:
        for n in {norm(m.get("name")), norm(str(m.get("id", "")).split("--")[-1])}:
            if n:
                idx.setdefault(n, (m, toks(m.get("name")) or toks(m.get("id"))))
    return idx


def find_entry(name, idx):
    n = norm(name)
    if not n:
        return None
    if n in idx:
        return idx[n][0]
    name_tokens = toks(name)
    best, best_len = None, 0
    for cand, (entry, cand_tokens) in idx.items():
        if not cand or not (cand in n or n in cand):
            continue
        extra = list(name_tokens)
        for t in cand_tokens:
            if t in extra:
                extra.remove(t)
        rest = [t for t in extra if t not in RESOLUTION_TOKENS]
        if any(t in VARIANT_TOKENS for t in rest):
            continue  # "Veo 3.1 Lite" 不是 "Veo 3.1"
        if len(cand) > best_len:
            best, best_len = entry, len(cand)
    return best


def board_readings(entry, board):
    """返回同榜主榜读数 (rank, score)；带 Silent 的行不是同一张榜，跳过。"""
    want = BOARD_LABEL.get(board)
    for b in entry.get("benchmarks", []):
        label = str(b.get("label", ""))
        if not want or want not in label or "silent" in label.lower():
            continue
        if b.get("rank") and b.get("score") is not None:
            return int(b["rank"]), num(b.get("score"))
        if b.get("metric") and b.get("value") is not None:
            return None, num(b.get("value"))
    return None, None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("tsv")
    ap.add_argument("--json", default=str(repo_root() / "src/data/models-unified.json"))
    ap.add_argument("--max", type=int, default=40)
    ap.add_argument("--all", action="store_true", help="连未变化的行也打印（调试用，会很长）")
    a = ap.parse_args()

    entries = json.load(open(a.json, encoding="utf-8"))
    idx = build_index(entries)

    out = []
    for line in open(a.tsv, encoding="utf-8"):
        f = line.rstrip("\n").split("\t")
        if len(f) < 7 or f[0] == "board":
            continue
        board, rank, elo, _samples, released, _price, model = f[:7]
        entry = find_entry(model, idx)
        if entry is None:
            out.append(f"NEW\t{board}\t{rank}\t{elo}\t{released}\t{model}")
            continue
        old_rank, old = board_readings(entry, board)
        new = num(elo) if not elo.startswith("1000") else 1000.0
        if old is None or new is None:
            continue
        rank_changed = old_rank is not None and old_rank != int(rank)
        if abs(old - new) >= 1 or rank_changed:
            rank_note = f"{old_rank}->{rank}" if rank_changed else f"{rank}"
            out.append(f"DRIFT\t{board}\t{entry['id']}\t{old:g}\t{new:g}\t{rank_note}\t{model}")
        elif a.all:
            out.append(f"SAME\t{board}\t{entry['id']}\t{new:g}\t{model}")

    for row in out[: a.max]:
        print(row)
    if len(out) > a.max:
        print(f"# 另有 {len(out) - a.max} 行未显示（--max 调整）", file=sys.stderr)
    n_new = sum(1 for r in out if r.startswith("NEW"))
    n_drift = sum(1 for r in out if r.startswith("DRIFT"))
    print(f"# 差异合计 {len(out)}：NEW {n_new} / DRIFT {n_drift}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
