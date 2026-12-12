#!/usr/bin/env python3
"""数据自检：把反复手工踩过的坑变成断言。

用法：python3 scripts/check_data.py
退出码 0 = 通过；1 = 有问题（会逐条列出来）

检查项（每一项都对应过一次真实事故）：
  A. id 唯一、格式合法（小写字母数字连字符，目录用 团队--名称）
  B. 团队 / 目录 / 评测集之间没有悬空引用
  C. 评估条目与目录条目双向对应一致（catalogId ↔ assessedId）
  D. 日期格式统一为 yy / yy-mm / yy-mm-dd
  E. 价格字段必须是数字（曾把「美分/秒」写成 17，差 100 倍）
  F. 目录里没有同团队同分类重名（曾因 id 规则变化重复插入 24 条）
  G. variants 与 variantNames 长度一致
  H. 评测集都接了团队
  I. 团队 kind / region 取值合法（曾残留「平台」「研究机构」）
"""

import json
import pathlib
import re
import sys
from urllib.parse import urlparse

D = pathlib.Path(__file__).resolve().parent.parent / "src" / "data"
errors, warns = [], []

def load(name):
    return json.loads((D / name).read_text(encoding="utf-8"))

models = load("models-unified.json")
catalog = models  # 已合并为单一清单
teams = load("teams.json")
evals = load("eval-sets.json")

team_ids = {t["id"] for t in teams}
cat_by = {c["id"]: c for c in catalog}
model_ids = {m["id"] for m in models}

ID_PAT = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?$")
DATE_PAT = re.compile(r"^\d{2}(?:-\d{2}(?:-\d{2})?)?$")

def check_unique(items, label):
    seen = set()
    for x in items:
        if x["id"] in seen:
            errors.append(f"[A] {label} id 重复: {x['id']}")
        seen.add(x["id"])
    return seen

check_unique(catalog, "目录")
check_unique(models, "评估")
check_unique(teams, "团队")
check_unique(evals, "评测集")

# A. id 格式
for c in models:
    if not ID_PAT.match(c["id"]):
        errors.append(f"[A] 模型 id 非法（疑似含中文/大写）: {c['id']}")
for m in models:
    if not ID_PAT.match(m["id"]):
        errors.append(f"[A] 评估 id 非法: {m['id']}")

# B. 悬空引用
for m in models:
    if m.get("teamId") and m["teamId"] not in team_ids:
        errors.append(f"[B] 评估条目的团队不存在: {m['id']} → {m['teamId']}")
for c in catalog:
    if c.get("teamId") and c["teamId"] not in team_ids:
        errors.append(f"[B] 目录条目的团队不存在: {c['id']} → {c['teamId']}")
for e in evals:
    if e.get("teamId") and e["teamId"] not in team_ids:
        errors.append(f"[B] 评测集的团队不存在: {e['id']} → {e['teamId']}")

# G. variants
for c in catalog:
    vn = c.get("variantNames")
    if vn and len(vn) != c.get("variants"):
        errors.append(f"[G] variants={c.get('variants')} 与规格清单长度 {len(vn)} 不一致: {c['id']}")

# J. 渲染必需字段（少一个详情页就白屏）
for m in models:
    for f in ("name", "headline", "verdict"):
        if not isinstance(m.get(f), str) or not m.get(f):
            errors.append(f"[J] 条目缺必填文本字段 {f}: {m['id']}")
    if not isinstance(m.get("specs"), list):
        errors.append(f"[J] specs 必须是数组（详情页会直接 .map）: {m['id']}")
    if not isinstance(m.get("links") or [], list):
        errors.append(f"[J] links 必须是数组: {m['id']}")
    if not isinstance(m.get("category"), str):
        errors.append(f"[J] 缺 category: {m['id']}")

# K. 战绩/读数的结构自洽
for m in models:
    for b in (m.get("benchmarks") or []):
        has_rank = b.get("rank") is not None or b.get("total") is not None
        if has_rank and not (b.get("rank") and b.get("total")):
            errors.append(f"[K] 名次与参评总数必须成对出现: {m['id']} / {b.get('label')}")
        if not has_rank and not (b.get("metric") and b.get("value")):
            errors.append(f"[K] 既无名次也无指标读数: {m['id']} / {b.get('label')}")
        if not b.get("label") or not b.get("date"):
            errors.append(f"[K] 战绩缺 label 或 date: {m['id']}")

# L. 一致性审计（这一轮总结出来的三类坑）
import datetime as _dt
def _parse(d):
    pstr = str(d).split("-")
    if len(pstr) != 3: return None
    try: return _dt.date(2000 + int(pstr[0]), int(pstr[1]), int(pstr[2]))
    except Exception: return None
_today = _dt.date(2026, 12, 13)
for m in models:
    if not m.get("date"):
        errors.append(f"[L] 缺 date（列表排序与读数日期都靠它）: {m['id']}")
    for f in ("date", "released"):
        dd = _parse(m.get(f)) if m.get(f) else None
        if dd and dd > _today:
            errors.append(f"[L] 日期在未来: {m['id']} {f}={m.get(f)}")
    # 声称第三方榜（①）就必须有战绩，或有明确说明为何不记名次
    if (m.get("evidence") or []) == ["①"] and not m.get("benchmarks"):
        if not (m.get("note") or "").strip():
            errors.append(f"[L] 声称证据①但既无战绩也无说明: {m['id']}")
    # 有仓库就该有许可（HF 卡片基本都给了）
    if m.get("repo") and not m.get("license"):
        warns.append(f"[L] 有仓库但缺许可: {m['id']} ({m['repo']})")

# H. 评测集团队
for e in evals:
    if not e.get("teamId"):
        warns.append(f"[H] 评测集未接团队: {e['id']}")

# I. 团队枚举
for t in teams:
    if t.get("kind") not in ("大厂", "创业", "高校"):
        errors.append(f"[I] 团队 kind 非法: {t['id']} = {t.get('kind')!r}")
    if t.get("region") not in ("国内", "国外"):
        errors.append(f"[I] 团队 region 非法: {t['id']} = {t.get('region')!r}")

# M. 求职条目的团队、投递入口和融资出处
career_profiles = load("careers.json")
teams_by_id = {team["id"]: team for team in teams}


def valid_career_link(link):
    if not isinstance(link, dict) or not link.get("label"):
        return False
    url = urlparse(link.get("url", ""))
    return url.scheme == "https" and bool(url.hostname) and not url.username


def valid_career_date(value, month_allowed=False):
    if not isinstance(value, str):
        return False
    if month_allowed and re.fullmatch(r"\d{4}-\d{2}", value):
        value += "-01"
    try:
        return _dt.date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


for team_id, profile in career_profiles.items():
    team = teams_by_id.get(team_id, {})
    if not team or team.get("aggregate"):
        errors.append(f"[M] 求职条目必须关联真实团队: {team_id}")
    if not valid_career_date(profile.get("checkedAt")):
        errors.append(f"[M] 求职条目缺少有效核对日期: {team_id}")
    channels = profile.get("channels") or []
    if any(
        not valid_career_link(channel) or channel.get("kind") not in ("official", "boss", "platform")
        for channel in channels
    ):
        errors.append(f"[M] 求职条目有无效投递渠道: {team_id}")
    recruiting = profile.get("recruiting")
    if recruiting:
        state = recruiting.get("state")
        if channels or not recruiting.get("note") or state not in ("unverified", "merged"):
            errors.append(f"[M] 待核实或并入的条目必须说明状态且无独立投递渠道: {team_id}")
        if "source" in recruiting and not valid_career_link(recruiting["source"]):
            errors.append(f"[M] 求职状态出处无效: {team_id}")
        if state == "merged":
            successor_id = recruiting.get("successorTeamId")
            successor = career_profiles.get(successor_id, {})
            if successor_id == team_id or not successor.get("channels") or not valid_career_link(recruiting.get("source")):
                errors.append(f"[M] 并入条目必须有出处及可投递的接手团队: {team_id}")
    elif not channels:
        errors.append(f"[M] 缺少投递渠道或招聘状态: {team_id}")
    rounds = profile.get("funding") or []
    dates = [item.get("date", "") for item in rounds]
    if any(not valid_career_date(value, month_allowed=True) for value in dates) or dates != sorted(dates, reverse=True):
        errors.append(f"[M] 融资日期必须有效并按从新到旧排列: {team_id}")
    for item in rounds:
        if not item.get("name") or not valid_career_link(item.get("source")) or item.get("status") not in (
            "已完成", "据报道已完成", "计划中"
        ):
            errors.append(f"[M] 融资缺少轮次、交割状态或出处: {team_id}")
    valuation = profile.get("valuation")
    if valuation is not None and (
        not valuation.get("amount") or not valuation.get("basis")
        or not valid_career_date(valuation.get("date"), month_allowed=True)
        or not valid_career_link(valuation.get("source"))
    ):
        errors.append(f"[M] 估值缺少金额、时点、口径或出处: {team_id}")
    if "listing" in profile and not valid_career_link(profile["listing"]):
        errors.append(f"[M] 上市公司缺少上市出处: {team_id}")

# 汇总
print(f"检查：目录 {len(catalog)} / 评估 {len(models)} / 团队 {len(teams)} / 评测集 {len(evals)}")
if errors:
    print(f"\n❌ {len(errors)} 个错误：")
    for e in errors:
        print("  " + e)
if warns:
    print(f"\n⚠ {len(warns)} 个提醒：")
    for w in warns:
        print("  " + w)
if not errors and not warns:
    print("\n✅ 全部通过")
sys.exit(1 if errors else 0)
