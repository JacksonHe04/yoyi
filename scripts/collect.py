#!/usr/bin/env python3
"""从 HF / OpenRouter / AIHOT 采集视觉模型的原始数据，落到 src/data/raw/。

只做取数与粗筛，不做判断：档位、结论这类需要人判断的字段不进这一层。
原始数据保留 source 与抓取日期，归一化在 build_catalog.py 里做。

用法：
  python3 scripts/collect.py            # 全量
  python3 scripts/collect.py --only hf  # 只跑某一源
"""

import argparse
import json
import pathlib
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "src" / "data" / "raw"
TODAY = date.today().isoformat()
SINCE = "2025-01-01"

UA = {"User-Agent": "vision-model-tracker/1.0", "Accept": "application/json"}


def get(url, timeout=40):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def dump(name, payload):
    RAW.mkdir(parents=True, exist_ok=True)
    p = RAW / f"{name}.json"
    p.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    n = len(payload) if isinstance(payload, list) else len(payload.get("data", []))
    print(f"  {name:28} {n} 条 → {p.relative_to(ROOT)}")


# ── HuggingFace：按任务标签取下载量高的仓库，再按创建时间筛 2025+ ──
HF_TAGS = [
    ("text-to-video", "视频生成"),
    ("image-to-video", "图生视频"),
    ("text-to-image", "图片生成"),
    ("image-to-image", "图像编辑"),
    ("image-to-3d", "图生 3D"),
    ("text-to-3d", "文生 3D"),
    ("image-text-to-text", "视觉理解"),
    ("video-text-to-text", "视频理解"),
]
HF_SEARCH = [("jepa", "JEPA"), ("world model", "世界模型"), ("vlm", "视觉理解")]


def collect_hf(limit=80):
    out = []
    for tag, cn in HF_TAGS:
        url = (
            "https://huggingface.co/api/models?pipeline_tag=%s"
            "&sort=downloads&direction=-1&limit=%d&full=true" % (tag, limit)
        )
        try:
            rows = get(url)
        except Exception as e:
            print(f"  ! {tag}: {str(e)[:60]}")
            continue
        keep = 0
        for r in rows:
            created = (r.get("createdAt") or "")[:10]
            if created and created < SINCE:
                continue
            out.append(
                {
                    "src": "hf",
                    "tag": tag,
                    "tagCn": cn,
                    "id": r.get("id"),
                    "created": created,
                    "downloads": r.get("downloads", 0),
                    "likes": r.get("likes", 0),
                    "license": (r.get("cardData") or {}).get("license"),
                    "pipeline": r.get("pipeline_tag"),
                    "fetched": TODAY,
                }
            )
            keep += 1
        print(f"  {tag:22} 取 {len(rows)} → 2025 起 {keep}")
        time.sleep(0.3)

    for q, cn in HF_SEARCH:
        url = (
            "https://huggingface.co/api/models?search=%s&sort=downloads"
            "&direction=-1&limit=40&full=true" % urllib.parse.quote(q)
        )
        try:
            rows = get(url)
        except Exception as e:
            print(f"  ! {q}: {str(e)[:60]}")
            continue
        keep = 0
        for r in rows:
            created = (r.get("createdAt") or "")[:10]
            if created and created < SINCE:
                continue
            out.append(
                {
                    "src": "hf",
                    "tag": q,
                    "tagCn": cn,
                    "id": r.get("id"),
                    "created": created,
                    "downloads": r.get("downloads", 0),
                    "likes": r.get("likes", 0),
                    "license": (r.get("cardData") or {}).get("license"),
                    "pipeline": r.get("pipeline_tag"),
                    "fetched": TODAY,
                }
            )
            keep += 1
        print(f"  search:{q:15} 取 {len(rows)} → 2025 起 {keep}")
        time.sleep(0.3)

    # 按仓库 id 去重
    seen, uniq = set(), []
    for r in out:
        if r["id"] in seen:
            continue
        seen.add(r["id"])
        uniq.append(r)
    dump("hf-models", uniq)
    return uniq


# ── OpenRouter：视频与图像生成是两套接口 ──
def collect_or():
    result = {}
    for name, url in [
        ("or-videos", "https://openrouter.ai/api/v1/videos/models"),
        ("or-models", "https://openrouter.ai/api/v1/models"),
    ]:
        try:
            data = get(url).get("data", [])
        except Exception as e:
            print(f"  ! {name}: {str(e)[:60]}")
            continue
        if name == "or-models":
            # 只留能产出图像或视频的
            data = [
                m
                for m in data
                if any(
                    k in json.dumps(m.get("architecture", {}))
                    for k in ('"image"', '"video"')
                )
                and "text" not in (m.get("architecture", {}).get("output_modalities") or [])
            ]
        for m in data:
            m["src"] = "openrouter"
            m["fetched"] = TODAY
        dump(name, data)
        result[name] = data
    return result


# ── AIHOT：模型发布动态（用于发现与对账） ──
def collect_aihot(limit=50):
    out = []
    for q in ["视频生成模型", "图像生成模型", "世界模型", "多模态模型", "3D 生成"]:
        url = "https://aihot.news/api/v1/agent/search?q=%s" % urllib.parse.quote(q)
        try:
            txt = urllib.request.urlopen(
                urllib.request.Request(url, headers=UA), timeout=30
            ).read().decode()
        except Exception as e:
            print(f"  ! aihot:{q} {str(e)[:50]}")
            continue
        out.append({"src": "aihot", "q": q, "fetched": TODAY, "raw_md": txt[:20000]})
        print(f"  aihot:{q:16} {len(txt)} 字符")
        time.sleep(1.2)
    dump("aihot-search", out)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["hf", "or", "aihot"], default=None)
    a = ap.parse_args()
    print(f"采集 {TODAY}（{SINCE} 起）")
    if a.only in (None, "hf"):
        print("HuggingFace:")
        collect_hf()
    if a.only in (None, "or"):
        print("OpenRouter:")
        collect_or()
    if a.only in (None, "aihot"):
        print("AIHOT:")
        collect_aihot()


if __name__ == "__main__":
    main()
