#!/usr/bin/env python3
"""把 aa_boards.mjs 的整页 dump 解析成 TSV。

用法：
  python3 scripts/aa_parse.py /tmp/yoyi-aa.txt > /tmp/yoyi-aa.tsv

输出列：board rank elo samples released price model
  rank     榜单名次（从 1 开始）
  elo      实测 Elo；1000 是锚点常数时写 1000(anchor)
  samples  投票样本数
  released 发布月份（AA 口径）
  price    每 1 分钟价格，或 No API available / Coming soon
"""
import re
import sys

RANK = re.compile(r"^\d+$")
RANGE = re.compile(r"^\d+-\d+$")
MONTH = re.compile(r"^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b", re.I)
MONEY = re.compile(r"(\$|No API|Coming soon|Free)", re.I)
NUM = re.compile(r"^[\d,]+$")


def parse_section(lines):
    rows = []
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        toks = [t.strip() for t in line.split("\t")]
        rank = None
        if toks and RANK.match(toks[0]):
            rank = int(toks[0])
            # 名次和区间可能在同一行（"1\t1-2\t"），也可能分行
            if len(toks) > 1 and RANGE.match(toks[1]):
                i += 1
            else:
                i += 1
                while i < n and not lines[i].strip():
                    i += 1
                if i < n and RANGE.match(lines[i].strip()):
                    i += 1
        if rank is None:
            i += 1
            continue

        while i < n and not lines[i].strip():
            i += 1
        if i >= n:
            break
        model = lines[i].strip()
        i += 1
        if "Page not found" in model:
            break

        while i < n and not lines[i].strip():
            i += 1
        elo = ""
        if i < n:
            v = lines[i].strip()
            if v == "Anchor":
                elo = "1000(anchor)"
            elif re.match(r"^\d+(\.\d+)?$", v):
                elo = v
            else:
                # 没有 Elo 行（异常结构），回退
                elo = ""
            i += 1

        # 找尾部那行：含 tab + 样本数 + 月份 + 价格
        samples = released = price = ""
        for _ in range(8):
            while i < n and not lines[i].strip():
                i += 1
            if i >= n:
                break
            cand = lines[i]
            i += 1
            if "\t" not in cand:
                continue
            parts = [p.strip() for p in cand.split("\t") if p.strip()]
            for p in parts:
                if not samples and NUM.match(p):
                    samples = p
                elif not released and MONTH.match(p):
                    released = p
                elif not price and MONEY.search(p):
                    price = p
            if samples or released or price:
                break

        rows.append((rank, elo, samples, released, price, model))
    return rows



def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "/tmp/yoyi-aa.txt"
    text = open(path, encoding="utf-8").read()
    parts = re.split(r"^=== (\w+) ===$", text, flags=re.M)
    print("board\trank\telo\tsamples\treleased\tprice\tmodel")
    for k in range(1, len(parts) - 1, 2):
        board, body = parts[k], parts[k + 1]
        if body.strip().startswith("ERROR") or body.strip().startswith("404"):
            print(f"# {board}: skipped ({body.strip().splitlines()[0]})", file=sys.stderr)
            continue
        for rank, elo, samples, released, price, model in parse_section(body.splitlines()):
            print(f"{board}\t{rank}\t{elo}\t{samples}\t{released}\t{price}\t{model}")


if __name__ == "__main__":
    main()
