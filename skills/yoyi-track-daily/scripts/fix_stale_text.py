#!/usr/bin/env python3
"""把文案里残留的旧 AA 读数同步到 `benchmarks` 的当前值。

补 apply_aa.py 的缺口：apply_aa 只改写「名次与分数紧邻成对」的形态，遇到
`AA 文生图 #83/118（936），26-11-28 读数`、`Elo 1170（第 2/40）` 这类把参评总数
也写进括号的写法会漏掉，于是同一页里 headline/specs 与榜行自相矛盾
（SKILL.md §0 铁律 3）。

定位榜行**先看句内榜别词**（文生图 / 图像编辑 / 文生视频 / 图生视频 / 视频编辑），
认不出榜别词时才退回按参评总数反查。分母只是线索、不是依据：换季时它会变（26-12-05
文生图 118→120、图像编辑 87→89），而且旧文案里出现过用错分母的写法
（`AA 文生视频 927（#35/40）`，那个 /40 是上一季图生视频的行数）。
替换时名次、分数、分母三样一起取自该条目当期榜行，所以换季不再需要手改历史分母，
`TOTAL2LABEL` 只作为兜底表存在。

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
    "45": "AA 文生视频",
    "46": "AA 图生视频",
    "17": "AA 视频编辑",
    "118": "AA 文生图",
    "120": "AA 文生图",
    "87": "AA 文生图",
    "88": "AA 文生图",
    "62": "AA 图像编辑",
    "63": "AA 图像编辑",
    "89": "AA 图像编辑",
}

# (正则, 模板) —— 模板里 r/t/s 取自正则分组，rank/score/bt 取自榜行。
# 分母一律取榜行的 total（bt），所以上季写下的 /40、/118、/87 会自己换成本期分母。
SHAPES = [
    (re.compile(r"#(?P<r>\d+)/(?P<t>\d+)（(?P<s>\d+)"), "#{rank}/{bt}（{score}"),
    (re.compile(r"(?P<s>\d+)（#(?P<r>\d+)/(?P<t>\d+)）"), "{score}（#{rank}/{bt}）"),
    (re.compile(r"第\s*(?P<r>\d+)/(?P<t>\d+)（(?P<s>\d+)"), "第 {rank}/{bt}（{score}"),
    (re.compile(r"Elo\s*(?P<s>\d+)（第\s*(?P<r>\d+)/(?P<t>\d+)）"), "Elo {score}（第 {rank}/{bt}）"),
]

# 匹配点之前句内的榜别词 -> 榜标签。先认榜别词，认不出再按分母反查：
# 分母会被换季改掉，而「这句说的是哪张榜」的真正依据是榜别词。
# 26-12-05 实跑：`AA 文生视频 927（#35/40）` 里的 /40 是上一季图生视频的分母，
# 纯按分母反查会把文生视频的句子改成图生视频的名次。
BOARD_KW = [
    ("文生图", "AA 文生图"),
    ("图像编辑", "AA 图像编辑"),
    ("文生视频", "AA 文生视频"),
    ("图生视频", "AA 图生视频"),
    ("视频编辑", "AA 视频编辑"),
]


def bench_maps(entry):
    """返回 (按分母索引, 按榜标签索引) 两张榜行表；分数必须纯数字，否则不拿来替换文案。"""
    by_total, by_lab = {}, {}
    for b in entry.get("benchmarks") or []:
        lab, rank, total, score = b.get("label"), b.get("rank"), b.get("total"), b.get("score")
        if not (lab and rank and total):
            continue
        row = b if re.fullmatch(r"\d+", str(score) or "") else {**b, "score": None}
        by_lab[str(lab)] = row
        if str(total) in TOTAL2LABEL and TOTAL2LABEL[str(total)] == lab:
            by_total[str(total)] = row
    return by_total, by_lab


def resolve(pre, tot, by_total, by_lab):
    best, lab = -1, None
    for kw, name in BOARD_KW:
        i = pre.rfind(kw)
        if i >= 0 and i > best:
            best, lab = i, name
    if lab and by_lab.get(lab) is not None:
        return by_lab[lab]
    return by_total.get(tot)


def clause_start(text, pos):
    """往前找本小句的起点：遇到 、；。，（ 就截断。
    不截会出跨小句误判——`2.6 文生图 #12/120（1167）、2.6 编辑 #11/87（1152）` 里
    第二个数最近榜别词是前一句的「文生图」，26-12-05 实跑被写成文生图那一行。"""
    cut = 0
    for sep in ("、", "；", "。", "，", "；"):
        i = text.rfind(sep, 0, pos)
        if i > cut:
            cut = i + 1
    return cut


def fix_field(text, boards, date, prev, stats):
    if not text:
        return text
    by_total, by_lab = boards
    out = text
    for pat, tpl in SHAPES:
        def repl(m):
            tot = m.group("t")
            pre = out[max(clause_start(out, m.start()), m.start() - 40):m.start()]
            b = resolve(pre, tot, by_total, by_lab)
            if not b:
                return m.group(0)
            # 档位 prose（同族的 Pro / Fast / Max…）不是主行，交给 aa_tiers.py 按榜面同族行重写；
            # 在这里替换会把档位塌成主行的数（26-12-03 / 26-12-04 连续两天踩到）。
            if is_tier_context(out[max(0, m.start() - 48):m.start()]):
                stats["tier_skip"] += 1
                return m.group(0)
            new = tpl.format(r=m.group("r"), t=tot, s=m.group("s"), rank=b["rank"],
                             score=b.get("score") or m.group("s"), bt=b["total"])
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
        boards = bench_maps(m)
        if not (boards[0] or boards[1]):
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
