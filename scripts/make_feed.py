"""生成订阅用的机器可读快照：dist 之前先跑，输出到 public/subscribe/latest.json。

给 Agent 的定时任务用：每天拉一次，按 id 与日期做 diff，不必解析站点 bundle。
"""
import json
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src" / "data"
OUT = ROOT / "public" / "subscribe" / "latest.json"


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def short(value):
    if not value:
        return ""
    return value[2:10] if len(value) >= 10 else value


def main():
    models = load("models-unified.json")
    teams = load("teams.json")
    evals = load("eval-sets.json")
    recs = load("recommendations.json")

    categories = {}
    for m in models:
        categories[m["category"]] = categories.get(m["category"], 0) + 1

    feed = {
        "site": {
            "name": "YOYI · 多模态行业追踪",
            "url": "https://jacksonhe04.github.io/yoyi-track/",
            "feed": "https://jacksonhe04.github.io/yoyi-track/subscribe/latest.json",
            "skill": "https://jacksonhe04.github.io/yoyi-track/subscribe/yoyi-track.md",
        },
        "generated_at": datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds"),
        "counts": {
            "models": len(models),
            "by_category": categories,
            "teams": len(teams),
            "eval_sets": len(evals),
            "recommendations": len(recs),
            "open_weights": sum(1 for m in models if (m.get("availability") or {}).get("weights") == "open"),
        },
        "freshness": {
            "models_latest_date": max((m["date"] for m in models if len(m["date"]) == 8), default=""),
            "models_latest_added": max((short(m.get("fetched")) for m in models if m.get("fetched")), default=""),
            "teams": max((t.get("checkedAt") or "" for t in teams), default=""),
            "eval_sets": max((e.get("checkedAt") or "" for e in evals), default=""),
            "recommendations": max((r.get("checkedAt") or "" for r in recs), default=""),
        },
        "models": [
            {
                "id": m["id"],
                "name": m["name"],
                "org": m.get("org", ""),
                "category": m["category"],
                "date": m["date"],
                "added": short(m.get("fetched")),
                "headline": m.get("headline", ""),
                "evidence": m.get("evidence", []),
                "tags": m.get("tags", []),
                "specs": m.get("specs", []),
                "benchmarks": m.get("benchmarks", []),
                "availability": m.get("availability", {}),
                "note": m.get("note", ""),
                "url": f"https://jacksonhe04.github.io/yoyi-track/#/model/{m['id']}",
            }
            for m in models
        ],
        "teams": [
            {
                "id": t["id"],
                "name": t["name"],
                "region": t.get("region"),
                "kind": t.get("kind"),
                "focus": t.get("focus", []),
                "note": t.get("note", ""),
                "links": t.get("links", []),
                "checkedAt": t.get("checkedAt", ""),
            }
            for t in teams
        ],
        "eval_sets": [
            {
                "id": e["id"],
                "name": e["name"],
                "modality": e.get("modality"),
                "maintainer": e.get("maintainer", ""),
                "purpose": e.get("purpose", ""),
                "size": e.get("size", ""),
                "metric": e.get("metric", ""),
                "metrics": e.get("metrics", []),
                "baseline": e.get("baseline", ""),
                "note": e.get("note", ""),
                "updated": e.get("updated", ""),
                "checkedAt": e.get("checkedAt", ""),
                "url": (e.get("doc") or {}).get("url", ""),
            }
            for e in evals
        ],
        "recommendations": [
            {
                "id": r["id"],
                "title": r["title"],
                "kind": r.get("kind"),
                "lang": r.get("lang"),
                "show": r.get("show", ""),
                "people": r.get("people", []),
                "minutes": r.get("minutes"),
                "url": r.get("url", ""),
                "why": r.get("why", ""),
                "checkedAt": r.get("checkedAt", ""),
            }
            for r in recs
        ],
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(feed, ensure_ascii=False, indent=1), encoding="utf-8")

    # 技能原文是 text/markdown，托管方不给 charset，浏览器会按 GBK 解成乱码。
    # 给人类看的一份走 HTML（自己声明 UTF-8），原文链接留在页顶。
    md = (OUT.parent / "yoyi-track.md").read_text(encoding="utf-8")
    import html as _html
    page = f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>YOYI 订阅技能说明</title>
<style>body{{margin:0;padding:32px 24px;background:#f6f3ea;color:#22201c;font:14px/1.75 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}}
main{{max-width:860px;margin:0 auto}}pre{{white-space:pre-wrap;word-break:break-word;background:#fffdf7;border:1px solid #e4dfd2;padding:20px;font:12.5px/1.7 ui-monospace,SFMono-Regular,Menlo,monospace}}
a{{color:#8a3a2a}}p.note{{color:#6b675f;font-size:12.5px}}</style></head>
<body><main><p class="note">这是给 Agent 安装的只读技能原文（UTF-8）。
原始 Markdown：<a href="/subscribe/yoyi-track.md">/subscribe/yoyi-track.md</a>　数据快照：<a href="/subscribe/latest.json">/subscribe/latest.json</a></p>
<pre>{_html.escape(md)}</pre></main></body></html>"""
    (OUT.parent / "yoyi-track.html").write_text(page, encoding="utf-8")
    print(f"订阅快照：{OUT}（模型 {len(models)} / 团队 {len(teams)} / 评测集 {len(evals)} / 推荐 {len(recs)}）")


if __name__ == "__main__":
    main()
