#!/usr/bin/env python3
"""保证「目录 / 模型」里引用的每个团队在 teams.json 里都存在。

已人工写过的团队字段不动；新出现的团队按 build_catalog 的元信息补一条最小可用记录，
之后可再人工完善（补官网、补方向说明）。
"""
import json, pathlib, re
from collections import defaultdict

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / "src" / "data"

teams = json.loads((D / "teams.json").read_text(encoding="utf-8"))
by_id = {t["id"]: t for t in teams}
models = json.loads((D / "models.json").read_text(encoding="utf-8"))
catalog = json.loads((D / "catalog.json").read_text(encoding="utf-8"))

# 新团队元信息（与 build_catalog.py 的 NEW_TEAM_META 保持一致，脚本各自可独立跑）
META = {
 "lightricks": ("Lightricks", "Lightricks", "创业", ["视频生成"], "LTX 系列，开源权重 + 影视级工序"),
 "microsoft": ("微软", "Microsoft", "大厂", ["3D 生成", "视觉理解"], "TRELLIS 做图生 3D；Florence 做视觉理解"),
 "zhipu": ("智谱", "Zhipu AI", "创业", ["图片生成", "视觉理解"], "GLM 系列，含视觉与图像生成"),
 "openmoss": ("OpenMOSS", "OpenMOSS Team", "学术", ["视频生成", "视觉理解"], "开源多模态与视频生成研究"),
 "mcg-nju": ("南大 MCG", "MCG-NJU", "学术", ["视频生成", "视觉理解"], "南京大学多媒体计算组"),
 "baidu": ("百度", "Baidu", "大厂", ["图片生成", "视觉理解"], "ERNIE 系列，含图像生成与 OCR 视觉理解"),
 "shengshu": ("生数科技", "Shengshu / Vidu", "创业", ["视频生成"], "Vidu 视频生成"),
 "huggingface": ("HuggingFace TB", "Hugging Face", "平台", ["视觉理解"], "SmolVLM 等小尺寸多模态模型"),
 "allenai": ("AI2", "Allen Institute for AI", "学术", ["视觉理解"], "Molmo / SAGE 系列开源多模态"),
 "apple": ("Apple", "Apple", "大厂", ["3D 生成", "视觉理解"], "视觉表征与 3D 重建研究"),
 "deepseek": ("DeepSeek", "DeepSeek", "创业", ["视觉理解"], "以文本为主，视觉侧有 OCR 与多模态探索"),
 "datalab": ("Datalab", "Datalab", "创业", ["视觉理解"], "Surya / Chandra 系列 OCR 与版面理解"),
 "depth-anything": ("Depth Anything", "Depth Anything", "学术", ["3D 生成"], "单目深度与几何估计"),
 "fastvideo": ("FastVideo", "FastVideo", "学术", ["视频生成"], "视频生成推理加速与蒸馏"),
 "cagliostrolab": ("Cagliostro Lab", "Cagliostro Lab", "创业", ["图片生成"], "Animagine 系列动漫图像模型"),
 "jd": ("京东", "JD", "大厂", ["图片生成"], "JoyAI 图像编辑"),
 "stability": ("Stability AI", "Stability AI", "创业", ["视频生成", "图片生成"], "Stable Diffusion 与虚拟相机"),
 "thinkingmachines": ("Thinking Machines", "Thinking Machines", "创业", ["视觉理解"], "Inkling 多模态"),
 "runway": ("Runway", "Runway", "创业", ["视频生成"], "Gen 系列与世界模型 GWM"),
 "xai": ("xAI", "xAI", "创业", ["图片生成", "视频生成"], "Grok Imagine 图像与视频"),
 "opengvlab": ("上海 AI Lab OpenGVLab", "OpenGVLab", "学术", ["视觉理解", "视频生成"], "InternVL / InternVideo 开源多模态"),
}

need = defaultdict(int)
for e in catalog + models:
    need[e["teamId"]] += 1

added = []
for tid, n in need.items():
    if tid in by_id:
        continue
    m = META.get(tid)
    if m:
        name, en, kind, focus, note = m
    else:
        name = en = tid.replace("hf-", "").replace("-", " ").title()
        kind, focus, note = "创业", [], ""
    rec = {"id": tid, "name": name, "nameEn": en, "kind": kind,
           "focus": focus, "note": note, "links": [], "auto": True}
    teams.append(rec); by_id[tid] = rec; added.append(tid)

teams.sort(key=lambda t: (bool(t.get("aggregate")), t["name"]))
(D / "teams.json").write_text(json.dumps(teams, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"团队总数 {len(teams)}，新增 {len(added)}：{added}")
missing = [t for t in need if t not in by_id]
print("仍缺失:", missing or "无")
