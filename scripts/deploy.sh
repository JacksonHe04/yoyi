#!/usr/bin/env bash
# 发布 YOYI 公开站到 Cloudflare Pages（https://yoyi.inon.space）。
#
# 认证二选一：
#   1) 本机 wrangler 登录态（npx wrangler login）
#   2) 环境变量 CLOUDFLARE_API_TOKEN（配合 CLOUDFLARE_ACCOUNT_ID 更快）
#
# 首次会自动创建 Pages 项目；自定义域名 yoyi.inon.space 在 Cloudflare 侧绑定一次即可，
# 之后每条命令都只是重新部署。
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT="${CF_PAGES_PROJECT:-yoyi}"
BRANCH="${CF_PAGES_BRANCH:-$(git rev-parse --abbrev-ref HEAD)}"
W="npx -y wrangler@4"

# prebuild 里含 check_data.py（0 error 才继续）与 make_feed.py（重生成订阅快照）
corepack pnpm build

if ! $W pages project list --json 2>/dev/null | grep -q "\"${PROJECT}\""; then
  echo "· Pages 项目 ${PROJECT} 不存在，创建中"
  $W pages project create "$PROJECT" --production-branch main
fi

$W pages deploy dist --project-name "$PROJECT" --branch "$BRANCH" --commit-dirty=true

echo "· 线上：https://yoyi.inon.space/ （DNS 与证书由 Cloudflare 侧的自定义域名提供）"
