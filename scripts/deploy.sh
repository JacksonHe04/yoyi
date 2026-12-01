#!/usr/bin/env bash
# 手动发布 YOYI 公开站到 Vercel，线上地址 https://yoyi.inon.space。
#
# 平时不用跑：Vercel 项目 yoyi 连着 JacksonHe04/yoyi 的 main，push 即自动构建上线。
# 这个脚本是兜底——改了域名绑定/项目结构，或云端构建挂了需要立刻强发时才用，
# 且必须跑在有 vercel 登录态的机器上。
#
# 认证二选一：本机 `vercel login` 的登录态，或环境变量 VERCEL_TOKEN。
# 可选：VERCEL_PROJECT（默认 yoyi）、VERCEL_SCOPE（团队 slug，留空即个人账号）。
#
# DNS 不在这里动：yoyi.inon.space 在 Cloudflare 上是一条 CNAME → cname.vercel-dns.com（仅 DNS），
# 域名绑在 Vercel 项目上；换部署项目只需把域名从一个项目挪到另一个项目，Cloudflare 不用改。
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT="${VERCEL_PROJECT:-yoyi}"
V="npx -y vercel@latest"
OPT=""
[ -n "${VERCEL_TOKEN:-}" ] && OPT="$OPT --token $VERCEL_TOKEN"
[ -n "${VERCEL_SCOPE:-}" ] && OPT="$OPT --scope $VERCEL_SCOPE"
if [ -z "${VERCEL_TOKEN:-}" ] && ! $V whoami >/dev/null 2>&1; then
  echo "既没有 VERCEL_TOKEN，本机也没有 vercel login，无法发布" >&2
  exit 1
fi

if [ ! -f .vercel/project.json ]; then
  echo "· 未关联 Vercel 项目，link 到 ${PROJECT}"
  $V link --yes --project "$PROJECT" $OPT
fi
$V pull --yes $OPT

# vercel build 按 vercel.json 装依赖并跑 buildCommand；
# prebuild 含 check_data.py（0 error 才继续）与 make_feed.py（重生成订阅快照）
$V build --prod $OPT
URL=$($V deploy --prebuilt --prod --yes $OPT | tail -1)

echo "· Vercel: $URL"
echo "· 线上：https://yoyi.inon.space/"
