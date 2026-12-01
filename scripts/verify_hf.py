#!/usr/bin/env python3
"""用 HuggingFace API 交叉核对带了 repo 的条目。

用法：
  python3 scripts/verify_hf.py            # 只报告
  python3 scripts/verify_hf.py --fix      # 顺手把 downloads / likes / license 校准为 HF 真值

核对项：
  - 仓库是否还存在（404/401 会列出来，401 多为门控仓库）
  - downloads / likes 与 HF 的差（超过 50% 且绝对值 >50 视为不一致）
  - license 与模型卡声明是否冲突（只在两边都有值时比较）
"""
import argparse, json, pathlib, time, urllib.request

D = pathlib.Path(__file__).resolve().parent.parent / "src" / "data"
UA = {"User-Agent": "yoyi-verify/1.0"}

def api(repo):
    req = urllib.request.Request(f"https://huggingface.co/api/models/{repo}", headers=UA)
    return json.loads(urllib.request.urlopen(req, timeout=20).read().decode())

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fix", action="store_true", help="把数值校准为 HF 真值")
    a = ap.parse_args()

    p = D / "models-unified.json"
    ms = json.loads(p.read_text(encoding="utf-8"))
    rows = [m for m in ms if m.get("repo") and not str(m["repo"]).startswith("http")]

    gone, mismatch, changed = [], [], 0
    for m in rows:
        try:
            d = api(m["repo"])
        except Exception as e:
            gone.append((m["id"], m["repo"], str(e)[:60]))
            continue
        dl, likes = d.get("downloads"), d.get("likes")
        lic = (d.get("cardData") or {}).get("license")

        if m.get("downloads") is not None and dl is not None:
            if abs((m["downloads"] or 0) - dl) > max(50, dl * 0.5):
                mismatch.append((m["id"], "downloads", m["downloads"], dl))
                if a.fix:
                    m["downloads"] = dl; changed += 1
        if lic and m.get("license") and str(lic).lower() != str(m["license"]).lower():
            mismatch.append((m["id"], "license", m["license"], lic))
            if a.fix:
                m["license"] = lic; changed += 1
        if a.fix and likes is not None and m.get("likes") != likes:
            m["likes"] = likes; changed += 1
        time.sleep(0.12)

    print(f"核对仓库 {len(rows)} 个 | 失效 {len(gone)} | 不一致 {len(mismatch)}")
    for x in gone:
        print("  失效:", x)
    for x in mismatch:
        print("  不一致:", x)
    if a.fix and changed:
        p.write_text(json.dumps(ms, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"已校准 {changed} 个字段")

if __name__ == "__main__":
    main()
