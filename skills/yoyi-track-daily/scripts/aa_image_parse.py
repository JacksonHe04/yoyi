#!/usr/bin/env python3
"""把 AA 图像榜（T2I / Editing）整页 innerText 解析成 TSV。

用法：
  python3 scripts/aa_image_parse.py /tmp/yoyi-aa-image-t2i.txt t2i > /tmp/yoyi-aa-image-t2i.tsv
  python3 scripts/aa_image_parse.py /tmp/yoyi-aa-image-edit.txt edit > /tmp/yoyi-aa-image-edit.tsv

列：board rank range elo samples released price model
"""
import re
import sys

ROW = re.compile(r"^(\d+)\t([0-9\-]+)\t$")
ELO = re.compile(r"^(\d{3,4})$")
SAMPLES = re.compile(r"^\t\t?([\d,]+)\t(.+?)\t(.+)$")


def parse(path, board):
    lines = open(path, encoding="utf-8").read().splitlines()
    out = []
    i = 0
    while i < len(lines):
        m = ROW.match(lines[i])
        if not m:
            i += 1
            continue
        rank, rng = int(m.group(1)), m.group(2)
        name = lines[i + 1].strip()
        elo = None
        for j in range(i + 2, min(i + 9, len(lines))):
            line = lines[j]
            if ELO.match(line.strip()):
                elo = int(line.strip())
            s = SAMPLES.match(line)
            if s and elo is not None:
                samples, released, price = s.group(1), s.group(2).strip(), s.group(3).strip()
                out.append(
                    [board, rank, rng, elo, samples.replace(",", ""), released, price, name]
                )
                i = j
                break
        i += 1
    return out


if __name__ == "__main__":
    path, board = sys.argv[1], sys.argv[2]
    rows = parse(path, board)
    print("board\trank\trange\telo\tsamples\treleased\tprice\tmodel")
    for r in rows:
        print("\t".join(str(x) for x in r))
    print(f"# {len(rows)} rows", file=sys.stderr)
