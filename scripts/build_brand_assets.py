#!/usr/bin/env python3
"""生成品牌位图资产：public/favicon-32.png 与 public/og.png。

为什么要有这个脚本：这两个是**位图**，改一个字母就得整张重画，手工作业必然会
和 favicon.svg / index.html 里的文案漂移。所以口径写死在这里，改品牌只改这里：

1. 图形标（§7.2）：左臂 = Observe（观察），右臂 = Imagine（想象），
   竖干 = 记下来（全站唯一朱色）。网格 24，描边 2.2；16px 档另见 favicon-16.svg（2.8）。
2. 配色（§6.1）：纸色底，墨色文字，朱色只落在竖干那一段。
3. 分享卡（§7.3）：1200×630，纸色 → 极淡晨昏的横向渐变 + 顶部 1px 金线，
   左侧字标 + 一行说明（模型数**从数据里数**，不写死）+ 主 slogan + 右下角图形标。

运行时用带 Pillow 的解释器（系统 python3 没有 Pillow）：

    ~/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/bin/python3 \
        scripts/build_brand_assets.py

字体用 macOS 自带的 Georgia（拉丁衬线）与 Songti / Hiragino Sans GB（中文）。
"""

from __future__ import annotations

import json
import pathlib
import re

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
DATA = ROOT / "src" / "data"

PAPER = (246, 243, 234)
PAPER_WARM = (237, 230, 214)  # og 渐变右端（§6.1 唯一允许的渐变）
INK = (26, 29, 27)
INK2 = (75, 83, 80)
SEAL = (179, 55, 43)  # #B3372B，唯一强调色
GILT = (176, 138, 74)  # #B08A4A，仅 1px 线

GEORGIA = "/System/Library/Fonts/Supplemental/Georgia.ttf"
SONGTI = "/System/Library/Fonts/Supplemental/Songti.ttc"
SANS = "/System/Library/Fonts/Hiragino Sans GB.ttc"

# 图形标在 24 网格里的三个笔画。
# 竖干起点抬到 9.5（两臂交于 11.5）：差这 2 格是为了让交汇处是实心的，
# 否则 butt 端帽会在 Y 的叉口留一个缺口。
MARK_ARM_LEFT = ((4, 3.5), (12, 11.5))
MARK_ARM_RIGHT = ((20, 3.5), (12, 11.5))
MARK_STEM = ((12, 9.5), (12, 20.5))


def draw_mark(draw: ImageDraw.ImageDraw, origin: tuple[float, float], size: float,
              stroke: float = 2.2) -> None:
    """在 (origin, size) 的方框里画图形标；grid 24 → size 像素。"""
    s = size / 24.0
    ox, oy = origin
    w = max(1, round(stroke * s))

    def pt(p: tuple[float, float]) -> tuple[float, float]:
        return (ox + p[0] * s, oy + p[1] * s)

    draw.line([pt(MARK_ARM_LEFT[0]), pt(MARK_ARM_LEFT[1])], fill=INK, width=w)
    draw.line([pt(MARK_ARM_RIGHT[0]), pt(MARK_ARM_RIGHT[1])], fill=INK, width=w)
    draw.line([pt(MARK_STEM[0]), pt(MARK_STEM[1])], fill=SEAL, width=w)


def model_count() -> int:
    """入档模型数：以 models-unified.json 为准（它是事实的唯一源）"""
    rows = json.loads((DATA / "models-unified.json").read_text(encoding="utf-8"))
    return len(rows) if isinstance(rows, list) else len(rows.get("models", []))


def brand_zh() -> str:
    """中文正名：从 src/types/index.ts 的 BRAND_ZH 取，别在图里写死（改过一次名了）"""
    src = (ROOT / "src" / "types" / "index.ts").read_text(encoding="utf-8")
    m = re.search(r'BRAND_ZH\s*=\s*"([^"]+)"', src)
    if not m:
        raise SystemExit("没在 src/types/index.ts 里找到 BRAND_ZH")
    return m.group(1)


def reading_date() -> str:
    """读数日：从 src/types/index.ts 的 WINDOW.updated 取，避免两边写死"""
    src = (ROOT / "src" / "types" / "index.ts").read_text(encoding="utf-8")
    m = re.search(r'WINDOW\s*=\s*\{[^}]*updated:\s*"([^"]+)"', src)
    if not m:
        raise SystemExit("没在 src/types/index.ts 里找到 WINDOW.updated")
    return m.group(1)


def build_favicon() -> None:
    """32×32 透明底：图形标本体，描边按 32/24 缩放"""
    size = 32
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw_mark(ImageDraw.Draw(im), (0, 0), size, stroke=2.2)
    out = PUBLIC / "favicon-32.png"
    im.save(out)
    print(f"wrote {out.relative_to(ROOT)} ({size}×{size})")


def gradient(w: int, h: int) -> Image.Image:
    """横向极淡渐变：纸色 → 晨昏色（§6.1 只允许出现在分享卡）"""
    im = Image.new("RGB", (1, 1))
    px = im.load()
    band = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(band)
    for x in range(w):
        t = x / (w - 1)
        c = tuple(round(a + (b - a) * t) for a, b in zip(PAPER, PAPER_WARM))
        d.line([(x, 0), (x, h)], fill=c)
    px[0, 0] = c  # noqa: F841 — 只为让类型检查知道 px 被用过
    return band


def build_og() -> None:
    w, h = 1200, 630
    im = gradient(w, h)
    d = ImageDraw.Draw(im)

    # 顶部 1px 金线（§7.3）
    d.line([(0, 0), (w, 0)], fill=GILT, width=2)

    # 字标：YOYI 用拉丁衬线，全大写是它的原生形态（§1.3）
    wordmark = ImageFont.truetype(GEORGIA, 130)
    d.text((96, 132), "YOYI", font=wordmark, fill=INK)

    # 一行说明：模型数与读数日都从数据取
    subtitle = ImageFont.truetype(SANS, 30)
    d.text(
        (96, 366),
        f"{brand_zh()} · {model_count()} 个模型 · {reading_date()} 读数",
        font=subtitle,
        fill=INK2,
    )

    # 主 slogan（§5.2），中文衬线；Songti.ttc 里 index 6 才是 Songti SC Regular
    # （index 0 是 Black，直接拿来用会把一句克制的 slogan 写成标语）
    slogan = ImageFont.truetype(SONGTI, 34, index=6)
    d.text((96, 500), "每个结论都带出处。", font=slogan, fill=INK)

    # 右下角图形标
    draw_mark(d, (1016, 420), 108, stroke=2.2)

    out = PUBLIC / "og.png"
    im.save(out)
    print(f"wrote {out.relative_to(ROOT)} ({w}×{h})")


def main() -> None:
    build_favicon()
    build_og()


if __name__ == "__main__":
    main()
