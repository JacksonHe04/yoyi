#!/usr/bin/env python3
"""specs/evidence/verdict 里的读数日期推进。

规则（保守）：某句同时满足
  1) 含 26-11-01 ~ 26-12-03 之间的日期，且该日期后面 12 字内出现「读数」，或该句含 AA/榜/第 N；
  2) 句内每一个 (#rank(/rank/N(score)) 都能在该条目今日已核验的 benchmarks 里对上；
才把日期换成当天。否则打 SKIP，交给人判断（多半是档位行或历史快照）。
"""
import json
import re
import sys
from datetime import date
from pathlib import Path

DRY = "--dry-run" in sys.argv
TODAY = "26-12-12"
LO, HI = date(2026, 11, 2), date(2026, 12, 11)
P = Path(__file__).resolve().parents[3] / "src/data/models-unified.json"
data = json.load(open(P, encoding="utf-8"))

DATE = re.compile(r"26-(\d\d)-(\d\d)")
PAIR = re.compile(r"(?:第|＃|#)\s*(\d+)(?:\s*/\s*(\d+))?\s*[（(]\s*([\d.]+)")
CTX = re.compile(r"读数|榜|第\s*\d|Elo|AA")


def stale(m):
    d = date(2026, int(m.group(1)), int(m.group(2)))
    return LO <= d <= HI


def score_eq(a, b):
    return a == b or a.rstrip("0").rstrip(".") == b or b.rstrip("0").rstrip(".") == a


def pairs_ok(seg, ok):
    ps = PAIR.findall(seg)
    if not ps:
        return False
    for r, t, s in ps:
        if not any(str(r) == str(a) and (score_eq(s, b)) for a, b in ok):
            return False
    return True


changed, skipped = 0, []
for m in data:
    ok = {(b.get("rank"), str(b.get("score"))) for b in m.get("benchmarks") or [] if b.get("rank")}

    def handle(obj, key, text, ident, field):
        global changed
        if not text:
            return text
        out = text
        for seg in re.split(r"[；;]", text):
            ds = [x for x in DATE.finditer(seg) if stale(x)]
            if not ds or not CTX.search(seg):
                continue
            if not pairs_ok(seg, ok):
                skipped.append((ident, field, seg[:90]))
                continue
            new = seg
            for x in sorted(ds, key=lambda z: -z.start()):
                new = new[: x.start()] + TODAY + new[x.end():]
            out = out.replace(seg, new)
            changed += 1
            print("FIX", ident, "|", field, "|", seg[:96], "==>", new[:96])
        return out

    for field in ("specs", "evidence"):
        for x in m.get(field) or []:
            if isinstance(x, dict) and x.get("value"):
                x["value"] = handle(x, "value", x["value"], m["id"], field)
    for field in ("verdict",):
        m[field] = handle(m, field, m.get(field), m["id"], field)

print("changed =", changed, "skipped =", len(skipped))
for s in skipped[:12]:
    print("  SKIP", s[0], s[1], "|", s[2])
if not DRY:
    P.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print("written")
