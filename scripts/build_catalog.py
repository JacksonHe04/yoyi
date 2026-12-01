#!/usr/bin/env python3
"""把 raw/ 里的原始采集归一化成 src/data/catalog.json。

规则（都可复核）：
1. 丢掉量化/打包/镜像仓库：看仓库名的量化标记 + 已知镜像组织；
2. 至少满足一条才算「真模型」：组织在已知实验室名单里，或下载量 ≥ 5 万；
3. 按家族聚簇：去掉尺寸/精度/变体后缀，同族只留下载量最高的一个代表，记 variants；
4. 组织映射到团队；新组织自动建团队条目（auto），后续再人工补充。

这一层不做能力判断（tier / verdict），只回答「存在什么、有没有权重、什么时候出的」。
"""

import json
import pathlib
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "src" / "data" / "raw"
OUT = ROOT / "src" / "data" / "catalog.json"
TODAY = date.today().isoformat()

# 已知量化/打包/镜像组织（这些是别人对权重的再加工，不是模型发布方）
MIRROR_ORGS = {
    "unsloth", "mradermacher", "quantstack", "comfy-org", "city96", "calcuis",
    "lmstudio-community", "bartowski", "thebloke", "prithivmlmods", "ista-daslab",
    "huihui-ai", "hauhaucs", "cdiamond", "sc117", "peculiar-ragdoll", "abiray",
    "safd-00", "maktzgls", "x1aox1a", "chriscoletech", "alexgusevski", "mlx-community",
    "gguf", "openvino", "onnx-community", "nunchaku", "wikeeyang", "raincandy",
    "autotrust", "yuxinlu1", "as-008", "danielhanchen", "modelcloud", "redhatai",
}
# 仓库名里出现这些词，说明是量化/微调/搬运版本
MIRROR_PAT = re.compile(
    r"(gguf|awq|gptq|onnx|mlx|fp8|fp4|int4|int8|4bit|8bit|nf4|imatrix|nvfp4|mxfp4|"
    r"abliterated|uncensored|quantiz|dequant|-mtp|mtp-|lora|qlora|distill|merge|"
    r"tiny-random|test|demo|playground|mirror|repack)",
    re.I,
)
# 只收「确实是模型发布方」的组织。个人搬运号、量化打包号一律不进目录，
# 这类仓库数量极多但作者不是模型方，收进来会把「谁做了什么」讲错。
LABS = {
    # 大厂与实验室
    "qwen", "wan-ai", "alibaba-pai", "tongyi-mai", "black-forest-labs", "tencent",
    "nvidia", "lightricks", "facebook", "meta", "google", "openai", "microsoft",
    "stabilityai", "baidu", "zai-org", "bytedance", "bytedance-research", "kuaishou",
    "minimax", "hunyuan", "internlm", "opengvlab", "skywork", "sensetime", "stepfun",
    "deepseek-ai", "moonshotai", "amazon", "apple", "salesforce", "jdopensource",
    "thinkingmachines", "huggingfacetb", "allenai", "fastvideo", "cagliostrolab",
    "datalab-to", "depth-anything",
    # 研究与学术
    "openmoss-team", "mcg-nju", "berkeley", "tsinghua", "pku", "shanghaitech",
    # 垂直/创业
    "vidu", "krea", "hi3d-official", "inspatio", "runway", "heygen", "sensetime-research",
}
MIN_DOWNLOADS_IF_UNKNOWN = None  # 不再靠下载量兜底

ORG_TEAM = {
    "qwen": "alibaba", "wan-ai": "alibaba", "alibaba-pai": "alibaba",
    "black-forest-labs": "bfl", "tencent": "tencent-hunyuan", "nvidia": "nvidia",
    "lightricks": "lightricks", "facebook": "meta-fair", "meta": "meta-fair",
    "google": "google-deepmind", "openai": "openai", "microsoft": "microsoft",
    "zai-org": "zhipu", "bytedance": "bytedance", "bytedance-research": "bytedance",
    "kuaishou": "kuaishou", "minimax": "minimax", "hunyuan": "tencent-hunyuan",
    "baidu": "baidu", "hi3d-official": "hi3d", "inspatio": "inspatio", "krea": "krea",
    "openmoss-team": "openmoss", "mcg-nju": "mcg-nju", "vidu": "shengshu",
    "tongyi-mai": "alibaba", "huggingfacetb": "huggingface", "allenai": "allenai",
    "apple": "apple", "deepseek-ai": "deepseek", "datalab-to": "datalab",
    "depth-anything": "depth-anything", "fastvideo": "fastvideo",
    "cagliostrolab": "cagliostrolab", "jdopensource": "jd", "skywork": "kunlun",
    "stabilityai": "stability", "thinkingmachines": "thinkingmachines",
    "runway": "runway", "heygen": "heygen", "opengvlab": "opengvlab",
}
NEW_TEAM_META = {
    "lightricks": ("Lightricks", "Lightricks", "创业", "LTX 系列，开源权重 + 影视级工序"),
    "microsoft": ("微软", "Microsoft", "大厂", "TRELLIS 系列做图生 3D；Florence 系列做视觉理解"),
    "zhipu": ("智谱", "Zhipu AI", "创业", "GLM 系列，含视觉与图像生成"),
    "openmoss": ("OpenMOSS", "OpenMOSS Team", "学术", "开源多模态与视频生成研究"),
    "mcg-nju": ("南大 MCG", "MCG-NJU", "学术", "南京大学多媒体计算组，视频与多模态研究"),
    "baidu": ("百度", "Baidu", "大厂", "ERNIE 系列，含图像生成与 OCR 视觉理解"),
    "shengshu": ("生数科技", "Shengshu / Vidu", "创业", "Vidu 视频生成"),
    "huggingface": ("HuggingFace TB", "Hugging Face", "平台", "SmolVLM 等小尺寸多模态模型"),
    "allenai": ("AI2", "Allen Institute for AI", "学术", "Molmo / SAGE 系列开源多模态"),
    "apple": ("Apple", "Apple", "大厂", "视觉表征与 3D 重建研究"),
    "deepseek": ("DeepSeek", "DeepSeek", "创业", "以文本为主，视觉侧有 OCR 与多模态探索"),
    "datalab": ("Datalab", "Datalab", "创业", "Surya / Chandra 系列 OCR 与版面理解"),
    "depth-anything": ("Depth Anything", "Depth Anything", "学术", "单目深度与几何估计"),
    "fastvideo": ("FastVideo", "FastVideo", "学术", "视频生成推理加速与蒸馏"),
    "cagliostrolab": ("Cagliostro Lab", "Cagliostro Lab", "创业", "Animagine 系列动漫图像模型"),
    "jd": ("京东", "JD", "大厂", "JoyAI 图像编辑"),
    "stability": ("Stability AI", "Stability AI", "创业", "Stable Diffusion 与虚拟相机等"),
    "thinkingmachines": ("Thinking Machines", "Thinking Machines", "创业", "Inkling 多模态"),
    "runway": ("Runway", "Runway", "创业", "Gen 系列与世界模型 GWM"),
    "xai": ("xAI", "xAI", "创业", "Grok Imagine 图像与视频"),
    "opengvlab": ("上海 AI Lab OpenGVLab", "OpenGVLab", "学术", "InternVL / InternVideo 系列开源多模态"),
}

HF_TAG_CAT = {
    "text-to-video": "video-gen", "image-to-video": "video-gen", "text-to-image": "image-gen",
    "image-to-image": "image-gen", "image-to-3d": "three-d", "text-to-3d": "three-d",
    "image-text-to-text": "vision", "video-text-to-text": "vision",
    "jepa": "jepa", "world model": "jepa", "vlm": "vision",
}

# 家族后缀：尺寸、精度、变体、版本语气词
SUFFIX = re.compile(
    r"[-_.](?:\d+(?:\.\d+)?[bmk]|a\d+(?:\.\d+)?b|instruct|chat|base|it|preview|"
    r"turbo|flash|lite|mini|small|medium|large|pro|max|plus|thinking|"
    r"text|davinci|zero|hf|pt|sft|rl|dpo|v\d+(?:\.\d+)?)$",
    re.I,
)


def family(name: str) -> str:
    prev = None
    cur = name
    while prev != cur:
        prev = cur
        cur = SUFFIX.sub("", cur)
    return cur or name


def is_mirror(org: str, name: str) -> bool:
    if org.lower() in MIRROR_ORGS:
        return True
    return bool(MIRROR_PAT.search(name))


def team_for(org: str):
    low = org.lower()
    if low in ORG_TEAM:
        return ORG_TEAM[low]
    return "hf-" + re.sub(r"[^a-z0-9]+", "-", low).strip("-")


def main():
    raw = json.loads((RAW / "hf-models.json").read_text(encoding="utf-8"))
    catalog = {}
    dropped = Counter()

    for r in raw:
        repo = r["id"]
        if "/" not in repo:
            dropped["无组织"] += 1
            continue
        org, name = repo.split("/", 1)
        if is_mirror(org, name):
            dropped["镜像/量化"] += 1
            continue
        dl = r.get("downloads") or 0
        if org.lower() not in LABS:
            dropped["非发布方组织（个人搬运/未知）"] += 1
            continue

        cat = HF_TAG_CAT.get(r["tag"], "vision")
        key = (org.lower(), family(name).lower())
        entry = catalog.get(key)
        if entry is None:
            catalog[key] = {
                "id": f"{org.lower()}--{re.sub(r'[^a-z0-9]+','-',family(name).lower()).strip('-')}",
                "name": family(name),
                "org": org,
                "teamId": team_for(org),
                "category": cat,
                "released": r.get("created") or "",
                "downloads": dl,
                "likes": r.get("likes") or 0,
                "license": r.get("license"),
                "repo": repo,
                "tags": {r["tagCn"]},
                "variants": 1,
                "sources": [{"label": "HuggingFace", "url": f"https://huggingface.co/{repo}"}],
                "fetched": TODAY,
            }
        else:
            entry["variants"] += 1
            entry["tags"].add(r["tagCn"])
            if dl > entry["downloads"]:
                entry.update(
                    downloads=dl, likes=r.get("likes") or 0, repo=repo,
                    released=r.get("created") or entry["released"],
                    license=r.get("license") or entry.get("license"),
                )
                entry["sources"] = [{"label": "HuggingFace", "url": f"https://huggingface.co/{repo}"}]

    # OpenRouter 视频模型也进目录（有 API、有每秒单价，但多数没有开放权重）
    try:
        orv = json.loads((RAW / "or-videos.json").read_text(encoding="utf-8"))
    except FileNotFoundError:
        orv = []
    or_team = {
        "alibaba": "alibaba", "bytedance": "bytedance", "google": "google-deepmind",
        "kwaivgi": "kuaishou", "minimax": "minimax", "black-forest-labs": "bfl",
        "heygen": "heygen", "runway": "runway", "x-ai": "xai", "openai": "openai",
    }
    for m in orv:
        author = m["id"].split("/")[0]
        key = ("openrouter", m["id"])
        skus = m.get("pricing_skus") or {}
        price = skus.get("duration_seconds_720p") or skus.get("per-video-second") or next(
            (v for k, v in skus.items() if "720" in k), None
        )
        catalog[key] = {
            "id": "or--" + re.sub(r"[^a-z0-9]+", "-", m["id"].lower()).strip("-"),
            "name": m.get("name", m["id"]).split(":")[-1].strip(),
            "org": author,
            "teamId": or_team.get(author, "hf-" + author),
            "category": "video-gen",
            "released": date.fromtimestamp(m.get("created", 0)).isoformat() if m.get("created") else "",
            "downloads": None,
            "likes": None,
            "license": None,
            "repo": None,
            "tags": {"视频生成 API"},
            "variants": 1,
            "api": m["id"],
            "pricePerSecond": price,
            "sources": [{"label": "OpenRouter", "url": f"https://openrouter.ai/{m['id']}"}],
            "fetched": TODAY,
        }

    out = sorted(catalog.values(), key=lambda e: -(e["downloads"] or 0))
    CAT_LABEL = {
        "video-gen": "视频生成", "image-gen": "图片生成", "vision": "视觉理解",
        "realtime": "实时视频生成", "three-d": "3D 生成", "jepa": "JEPA",
    }
    for e in out:
        e["tags"] = [t for t in sorted(e["tags"]) if t != CAT_LABEL.get(e["category"])]
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    print(f"目录条目 {len(out)}（丢弃 {dict(dropped)}）")
    print("按分类:", dict(Counter(e["category"] for e in out)))
    print("按团队(前12):", Counter(e["teamId"] for e in out).most_common(12))
    print("年份:", dict(Counter((e["released"] or "?")[:4] for e in out)))
    newteams = sorted({e["teamId"] for e in out if e["teamId"].startswith("hf-")})
    print(f"待建团队 {len(newteams)}: {newteams[:12]}")


if __name__ == "__main__":
    main()
