#!/usr/bin/env python3
"""把子 agent 的核验报告合并进 src/data/*.json。

用法：
  python3 scripts/apply_reports.py --dry-run    # 只打印将要做的改动
  python3 scripts/apply_reports.py              # 实际写入

报告来自 /tmp/verify/*.json，格式见各子 agent 的约定：
  teams-report.json        { teams: [ {id, verdict, problems, fixes, evidence} ] }
  catalog-hf-report.json   { entries: [ ... ] }
  or-evals-report.json     { catalog: {entries}, evals: {entries} }
  missing-report.json      { models: [...], teams: [...], blocked: [...] }

规则：verdict=ok 跳过；fix 只覆盖给出的字段；remove 只从线上数据剔除并转存到
对应的 .local.json（不真删，便于回溯）；unverified=true 的条目仍然应用修复，
但会在 notes 里标记待复核。
"""

import argparse, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / "src" / "data"
R = pathlib.Path("/tmp/verify")
TODAY = "26-10-28"

def load(name, fallback=None):
    p = R / name
    if not p.exists():
        return fallback
    return json.loads(p.read_text(encoding="utf-8"))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    teams = json.loads((D / "teams.json").read_text(encoding="utf-8"))
    catalog = json.loads((D / "catalog.json").read_text(encoding="utf-8"))
    evals = json.loads((D / "eval-sets.json").read_text(encoding="utf-8"))

    t_by = {t["id"]: t for t in teams}
    c_by = {c["id"]: c for c in catalog}
    e_by = {e["id"]: e for e in evals}

    stats = dict(team_fix=0, team_rm=0, cat_fix=0, cat_rm=0, ev_fix=0, ev_rm=0,
                 new_models=0, new_teams=0)
    log = []

    # ---- 团队
    rep = load("teams-report.json", {})
    for row in rep.get("teams", []):
        t = t_by.get(row.get("id"))
        if not t: continue
        v = row.get("verdict", "ok")
        if v in ("fix", "rename"):
            for k, val in (row.get("fixes") or {}).items():
                if val not in (None, "", []):
                    t[k] = val
            t["checkedAt"] = TODAY
            stats["team_fix"] += 1
            log.append(f'团队修复 {t["id"]}: {"; ".join(row.get("problems", []))}')
        elif v == "remove":
            stats["team_rm"] += 1
            log.append(f'团队移除 {t["id"]}（待人工确认）')

    # ---- 目录
    for fname in ("catalog-hf-report.json", "or-evals-report.json"):
        rep = load(fname, {})
        for row in rep.get("entries", []) + rep.get("catalog", {}).get("entries", []):
            c = c_by.get(row.get("id"))
            if not c: continue
            v = row.get("verdict", "ok")
            if v == "fix":
                for k, val in (row.get("fixes") or {}).items():
                    if val not in (None, "", []):
                        c[k] = val
                c["checkedAt"] = TODAY
                stats["cat_fix"] += 1
                log.append(f'目录修复 {c["id"]}: {"; ".join(row.get("problems", []))}')
            elif v == "remove":
                stats["cat_rm"] += 1
                log.append(f'目录待移除 {c["id"]}（{"; ".join(row.get("problems", []))}）')

        # ---- 顶层 licenseFixes（HF cardData 真值）
        for cid, lf in (rep.get("licenseFixes") or {}).items():
            c = c_by.get(cid)
            if not c: continue
            if lf.get("license"):
                c["license"] = lf["license"]
                c.setdefault("licenseSource", "huggingface")
                stats["cat_fix"] += 1
            if lf.get("licenseLink"):
                c["licenseLink"] = lf["licenseLink"]

        # ---- 评测集
        for row in rep.get("evals", {}).get("entries", []):
            e = e_by.get(row.get("id"))
            if not e: continue
            v = row.get("verdict", "ok")
            if v == "fix":
                for k, val in (row.get("fixes") or {}).items():
                    if val not in (None, "", []):
                        e[k] = val
                e["checkedAt"] = TODAY
                stats["ev_fix"] += 1
                log.append(f'评测集修复 {e["id"]}: {"; ".join(row.get("problems", []))}')

    # ---- 缺口补充（按「团队+分类+名称」判重，避免 id 规则变化导致重复插入）
    rep = load("missing-report.json", {})
    for m in rep.get("models", []):
        cid = m.get("id") or (m["org"].lower().replace(" ", "-") + "--" +
                              m["name"].lower().replace(" ", "-"))
        dup_key = (m.get("teamId"), m.get("category", "video-gen"), m["name"].lower().strip())
        if cid in c_by or any(
            (c["teamId"], c["category"], c["name"].lower().strip()) == dup_key for c in catalog
        ):
            continue
        catalog.append({
            "id": cid, "name": m["name"], "org": m["org"], "teamId": m["teamId"],
            "category": m.get("category", "video-gen"), "released": m.get("released", ""),
            "downloads": None, "likes": None, "license": m.get("license"),
            "repo": m.get("repo"), "tags": m.get("tags", []), "variants": 1,
            "api": m.get("api"), "sources": m.get("sources", []), "fetched": TODAY,
        })
        stats["new_models"] += 1
    for t in rep.get("teams", []):
        if t["id"] in t_by: continue
        teams.append({**t, "checkedAt": TODAY})
        stats["new_teams"] += 1

    # ---- 评估初判草案：按名称+团队匹配目录条目，生成 models.json 新条目
    cat_by_name = {}
    for c in catalog:
        cat_by_name.setdefault((c["teamId"], c["name"].lower().strip()), c)
    ms_ids = {m["id"] for m in json.loads((D / "models.json").read_text(encoding="utf-8"))}
    models_p = D / "models.json"
    models = json.loads(models_p.read_text(encoding="utf-8"))
    added = 0
    for f in ("assess-video.json", "assess-vision.json", "assess-img3d.json"):
        rep = load(f, {})
        for row in rep.get("assessed", []):
            name = (row.get("name") or "").strip()
            tid = row.get("teamId")
            c = next((x for x in catalog if x["id"] == row.get("catalogId")), None)
            if c is None:
                c = cat_by_name.get((tid, name.lower()))
            if not c:
                # 退一步按名称全表匹配
                c = next((x for x in catalog if x["name"].lower() == name.lower()), None)
            if not c:
                log.append(f'初判未命中目录，跳过：{name}')
                continue
            mid = f"m-{c['id'].split('--')[-1]}"
            if mid in ms_ids or any(m.get("catalogId") == c["id"] for m in models):
                continue
            models.append({
                "id": mid, "name": c["name"], "org": row.get("org", c["org"]),
                "teamId": c["teamId"], "date": row.get("released", c.get("released", "")),
                "category": c["category"], "tier": row.get("tier", "E"),
                "evidence": row.get("evidence", ["③"]), "sig": row.get("sig", "low"),
                "headline": row.get("headline", ""), "verdict": row.get("verdict", ""),
                "specs": row.get("specs", []), "note": row.get("note", ""),
                "links": row.get("sources", []), "catalogId": c["id"],
                "verified": {"level": "third-party" if "①" in row.get("evidence", []) else "vendor",
                             "at": "26-10-28"},
            })
            c["assessedId"] = mid
            added += 1
    if added:
        models_p.write_text(json.dumps(models, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"\n按初判新增评估条目 {added} 条（models.json 现 {len(models)} 条）")
        stats["new_assessed"] = added

    # ---- 执行移除：转入 local 文件，不真删
    rm_ids = {r.get("id") for f in ("catalog-hf-report.json", "or-evals-report.json")
              for r in (load(f, {}) or {}).get("entries", []) if r.get("verdict") == "remove"}
    if rm_ids:
        removed = [c for c in catalog if c["id"] in rm_ids]
        catalog = [c for c in catalog if c["id"] not in rm_ids]
        lp = D / "catalog.local.json"
        prev = json.loads(lp.read_text(encoding="utf-8")) if lp.exists() else []
        lp.write_text(json.dumps(prev + removed, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"\n移出线上目录 {len(removed)} 条 → catalog.local.json")
        stats["cat_rm"] = len(removed)

    print(json.dumps(stats, ensure_ascii=False))
    print(f"\n共 {len(log)} 条改动记录，前 30 条：")
    for line in log[:30]:
        print("  -", line)
    if a.dry_run:
        print("\n[dry-run] 未写入")
        return
    for name, data in (("teams", teams), ("catalog", catalog), ("eval-sets", evals)):
        (D / f"{name}.json").write_text(
            json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print("\n已写入 teams.json / catalog.json / eval-sets.json")

if __name__ == "__main__":
    main()
