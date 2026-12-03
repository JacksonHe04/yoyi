#!/usr/bin/env python3
"""把文案里残留的旧 AA 读数同步到 `benchmarks` 的当前值。

补 apply_aa.py 的缺口：apply_aa 只改写「名次与分数紧邻成对」的形态，遇到
`AA 文生图 #83/118（936），26-11-28 读数`、`Elo 1170（第 2/40）` 这类把参评总数
也写进括号的写法会漏掉，于是同一页里 headline/specs 与榜行自相矛盾
（SKILL.md §0 铁律 3）。

键是**参评总数**：当期一个 total 唯一对应一张榜（39 文生视频 / 40 图生视频 /
12 视频编辑 / 118 文生图 / 87 图像编辑），所以能从 `#R/T（S）` 反查该条目的新读数。
榜单换季（行数变了）要同步改 TOTAL2LABEL，否则脚本会安静地不改。

`26-11-28 读数` 这类日期只在同一串里出现「AA」时才跟着改，避免误伤 LMArena 的快照日期。

用法：
  python3 scripts/fix_stale_text.py --date 26-12-02 --prev-date 26-11-28 --dry-run
  python3 scripts/fix_stale_text.py --date 26-12-02 --prev-date 26-11-28
"""
import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from aa_tiers import is_tier_context  # noqa: E402

DATA = Path(__file__).resolve().parents[3] / "src/data/models-unified.json"

# total -> benchmark label（当期；榜面行数变了要同步这里）
TOTAL2LABEL = {
    "39": "AA 文生视频",
    "40": "AA 图生视频",
    "41": "AA 图生视频",
    "12": "AA 视频编辑",
    "118": "AA 文生图",
    "87": "AA 图像编辑",
}

# (正则, 模板) —— 模板里 r/t/s 取自正则分组，rank/score 取自榜行
SHAPES = [
    (re.compile(r"#(?P<r>\d+)/(?P<t>\d+)（(?P<s>\d+)"), "#{rank}/{t}（{score}"),
    (re.compile(r"(?P<s>\d+)（#(?P<r>\d+)/(?P<t>\d+)）"), "{score}（#{rank}/{t}）"),
    (re.compile(r"第\s*(?P<r>\d+)/(?P<t>\d+)（(?P<s>\d+)"), "第 {rank}/{t}（{score}"),
    (re.compile(r"Elo\s*(?P<s>\d+)（第\s*(?P<r>\d+)/(?P<t>\d+)）"), "Elo {score}（第 {rank}/{t}）"),
]


def bench_by_label(entry):
    """按参评总数索引可用榜行；分数必须纯数字，否则不拿来替换文案。"""
    out = {}
    for b in entry.get("benchmarks") or []:
        lab, rank, total, score = b.get("label"), b.get("rank"), b.get("total"), b.get("score")
        if not (lab and rank and total):
            continue
        if str(total) in TOTAL2LABEL and TOTAL2LABEL[str(total)] == lab:
            out[str(total)] = b if re.fullmatch(r"\d+", str(score) or "") else {**b, "score": None}
    return out


def fix_field(text, boards, date, prev, stats):
    if not text:
        return text
    out = text
    for pat, tpl in SHAPES:
        def repl(m):
            tot = m.group("t")
            b = boards.get(tot)
            if not b:
                return m.group(0)
            # 档位 prose（同族的 Pro / Fast / Max…）不是主行，交给 aa_tiers.py 按榜面同族行重写；
            # 在这里替换会把档位塌成主行的数（26-12-03 / 26-12-04 连续两天踩到）。
            if is_tier_context(out[max(0, m.start() - 48):m.start()]):
                stats["tier_skip"] += 1
                return m.group(0)
            new = tpl.format(r=m.group("r"), t=tot, s=m.group("s"),
                             rank=b["rank"], score=b.get("score") or m.group("s"))
            if new != m.group(0):
                stats["num"] += 1
            return new
        out = pat.sub(repl, out)
    if prev and "AA" in out and f"{prev} 读数" in out:
        out = out.replace(f"{prev} 读数", f"{date} 读数")
        stats["date"] += 1
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", required=True, help="本次读数日 YY-MM-DD")
    ap.add_argument("--prev-date", default="", help="上一次 AA 刷新日 YY-MM-DD")
    ap.add_argument("--data", default=str(DATA))
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    data = json.load(open(args.data, encoding="utf-8"))
    changed, stats = 0, {"num": 0, "date": 0, "tier_skip": 0}
    for m in data:
        boards = bench_by_label(m)
        if not boards:
            continue
        before = json.dumps(m, ensure_ascii=False)
        for k in ("headline", "verdict", "note"):
            if m.get(k):
                m[k] = fix_field(m[k], boards, args.date, args.prev_date, stats)
        for s in m.get("specs") or []:
            if s.get("value"):
                s["value"] = fix_field(s["value"], boards, args.date, args.prev_date, stats)
        if m.get("tags"):
            m["tags"] = [fix_field(t, boards, args.date, args.prev_date, stats) for t in m["tags"]]
        if json.dumps(m, ensure_ascii=False) != before:
            changed += 1
            print("FIX", m["id"])
    print(f"entries_changed={changed} num={stats['num']} date={stats['date']} tier_skip={stats['tier_skip']}")
    if not args.dry_run:
        Path(args.data).write_text(
            json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8"
        )
        print("WRITTEN", len(data))


if __name__ == "__main__":
    main()
