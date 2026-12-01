#!/usr/bin/env bash
# 发布 YOYI 公开站到 Vercel，线上地址 https://yoyi.inon.space。
#
# 认证：环境变量 VERCEL_TOKEN（Vercel 后台 Account Settings → Settings → Tokens 生成）。
# 可选：VERCEL_PROJECT（默认 yoyi）、VERCEL_SCOPE（团队 slug，留空即个人账号）。
#
# DNS 不在这里动：yoyi.inon.space 的解析记录建在 Cloudflare 的 inon.space zone 上
# （CNAME 指向 Vercel 的 cname.vercel-dns.com），自定义域名在 Vercel 项目里绑一次，
# 之后每次发布都只是重新部署。
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT="${VERCEL_PROJECT:-yoyi}"
V="npx -y vercel@latest"
if [ -z "${VERCEL_TOKEN:-}" ]; then
  echo "缺 VERCEL_TOKEN，无法发布（Vercel 后台生成一个 API Token 再跑）" >&2
  exit 1
fi
SCOPE_OPT=""
[ -n "${VERCEL_SCOPE:-}" ] && SCOPE_OPT="--scope $VERCEL_SCOPE"

# prebuild 里含 check_data.py（0 error 才继续）与 make_feed.py（重生成订阅快照）
corepack pnpm build

if [ ! -f .vercel/project.json ]; then
  echo "· 未关联 Vercel 项目，link 到 ${PROJECT}"
  $V link --yes --project "$PROJECT" --token "$VERCEL_TOKEN" $SCOPE_OPT
fi

$V build --prod --token "$VERCEL_TOKEN" $SCOPE_OPT
URL=$($V deploy --prebuilt --prod --yes --token "$VERCEL_TOKEN" $SCOPE_OPT | tail -1)

echo "· Vercel: $URL"
echo "· 线上：https://yoyi.inon.space/ （解析记录在 Cloudflare，域名绑定在 Vercel 侧）"
