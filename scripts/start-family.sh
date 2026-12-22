#!/usr/bin/env bash
# scripts/start-family.sh — 本机一键起 lab 家族 8 后端（7 业务栈 5201/5204/5205/5206/5207/5211/5213
#                          + rules 5214 M06/M04 域）+ live vitest + gate
#
# 用途: 在本机 (Git Bash / macOS / Linux) 模拟 .github/workflows/ci.yml 的核心步骤,
# 跑通 lab 家族 contract-test 完整 live 验证（满档收敛配方，conventions
# contract-test-run-live.md「满档收敛配方」节；stack.json trace_env 全 7 targets
# + CONTRACT_RULES_TARGET=rules + lab-token fixture 同源密钥，少起一个 =
# mode=unit 假契约红 / skip=0 硬门红）。仿 saas-identity-platform-contract-test
# 同名脚本 2026-12-22 七后端版（同批镜像，saasp CT 6d40ea9 先行）。
#
# 前提 (CI runner 自动满足, 本机要手动确保):
#   1. 10 sibling 仓已在 ../lab-management-system-{shared,aspnetcore,springboot,nextjs,
#      rails,fastapi,go,django,rules}/
#      (suite 作为 multi-repo-family 用 gitlink 挂载, 本仓库目录下 output/ 自带)
#   2. 本机 PG 127.0.0.1:54321 可达, 库 lab_dev（2026-10-12 人裁 dev/test=本机；
#      远程 100.79.128.25:5432 只剩 prod——旧脚本的 Tailscale dev 接线已废弃）。
#      DB-First：schema/种子真源=shared 迁移已应用的 lab_dev 存量，本脚本不 migrate。
#      8 真后端共库 lab_dev =「前端不可区分」的物理基础
#   3. dotnet 8 SDK + JDK 21 + Maven + Node 24 + Ruby 3.4 + Go 1.27 已装；
#      全局 python 有 uvicorn/django（家族约定 anaconda，PY_EXE 可覆盖）
#   4. 8 端口 5201/5204/5205/5206/5207/5211/5213/5214 空闲（conventions §6 lab=5200 段；
#      5207 fastapi X07 / 5211 go X13 / 5213 django X17 / 5214 rules X18 槽位）
#
# SSO 真链（恒真链，2026-09-20 人裁 no-sso 降级已删）：密码登录内部走 saas 服务账号
# 换 token/菜单快照（membership 信 saas）——需 saas IdP 5101 在跑且 saas_dev 已 seed
# （alice/dev123456 + OAuth client lab-management）。全部 8 后端 LAB_SAAS_BASE_URL
# 统一指 http://localhost:5101（勿混黑洞端口：真/降级快照内容不同，比对必红）。
#
# 与 ci.yml 区别:
#   - 不 git clone (本机 sibling 已在)
#   - 不 docker 起 PG (本机直连 127.0.0.1:54321)
#   - trap cleanup EXIT 自动 kill 8 后端子进程 (含 Ctrl+C)
#   - healthcheck 路径与 ci.yml 同源 (改一处必须同步另一处)
#
# 用法:
#   cd output/lab-management-system-contract-test
#   bash scripts/start-family.sh
#
# 退出码:
#   0 全部通过 (vitest 无契约分叉 + trace shape 断言过 + gate exit 0)
#   1 任一 healthcheck 失败 / trace shape 不符 / gate 非 0
#   2 前置检查失败
#
# 注: live vitest 发现契约分叉是 contract-test 的本职输出, 不算脚本故障 ——
#     exit code 以 trace shape + L5/L0.5 gate 为准 (与 saas 版一致, vitest
#     failed 只打日志不改变 exit code)。

set -euo pipefail

# === 路径定位 ===
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SUITE_ROOT="$(cd "$CT_ROOT/../.." && pwd)"

# sibling 仓都在 suite 根的 output/ 下, 与 contract-test 平级
SHARED_DIR="$SUITE_ROOT/output/lab-management-system-shared"
ASPNETCORE_DIR="$SUITE_ROOT/output/lab-management-system-aspnetcore"
SPRINGBOOT_DIR="$SUITE_ROOT/output/lab-management-system-springboot"
NEXTJS_DIR="$SUITE_ROOT/output/lab-management-system-nextjs"
RAILS_DIR="$SUITE_ROOT/output/lab-management-system-rails"
FASTAPI_DIR="$SUITE_ROOT/output/lab-management-system-fastapi"
GO_DIR="$SUITE_ROOT/output/lab-management-system-go"
DJANGO_DIR="$SUITE_ROOT/output/lab-management-system-django"
# rules(5214)：M06/M04 域唯一活后端（ADR-0062 收敛批④）——7 前后端的 report-names/
# catalog 等 M06 读面已摘除，CT receipts 前置链 lookupCategoryCode 探测序也经
# CONTRACT_RULES_TARGET 打 rules。不起 rules = 130 skip + 「无可用类别」全靶红
# （2026-12-22 首航实锤）。
RULES_DIR="$SUITE_ROOT/output/lab-management-system-rules"
# print(5215)：M06.F11 PDF 渲染 canonical（独立 Spring 服务，无 DB 纯渲染）——
# print.test.ts 经 CONTRACT_PRINT_TARGET 通道打（print 不进 CONTRACT_TARGETS：
# 比对测试全量吃 selectedTargets，print 无业务路由=全 404 红）。
PRINT_DIR="$SUITE_ROOT/output/lab-management-system-print"

mkdir -p "$CT_ROOT/.runtime-logs"

# === 1. 前置检查 ===
echo "=== [1/6] 工具链 + sibling 仓 + 端口 ==="
missing_tools=()
for t in node npm dotnet mvn java python curl ruby bundle go; do
  if ! command -v "$t" >/dev/null 2>&1; then
    missing_tools+=("$t")
  fi
done
# Git Bash 常见坑：RubyInstaller 不在 PATH（本机 /c/Ruby34-x64/bin），补一次再验
if [ -d /c/Ruby34-x64/bin ]; then
  export PATH="/c/Ruby34-x64/bin:$PATH"
  missing_tools=($(for t in node npm dotnet mvn java python curl ruby bundle go; do
    command -v "$t" >/dev/null 2>&1 || echo "$t"
  done))
fi
if [ ${#missing_tools[@]} -gt 0 ]; then
  echo "FAIL: 缺工具链: ${missing_tools[*]}" >&2
  exit 2
fi

missing_repos=()
for d in "$SHARED_DIR" "$ASPNETCORE_DIR" "$SPRINGBOOT_DIR" "$NEXTJS_DIR" "$RAILS_DIR" "$FASTAPI_DIR" "$GO_DIR" "$DJANGO_DIR" "$RULES_DIR" "$PRINT_DIR"; do
  if [ ! -d "$d" ]; then
    missing_repos+=("$d")
  fi
done
if [ ${#missing_repos[@]} -gt 0 ]; then
  echo "FAIL: 缺 sibling 仓: ${missing_repos[*]}" >&2
  echo "  suite 用 gitlink 挂载, 仓应该在 $SUITE_ROOT/output/lab-management-system-*/" >&2
  exit 2
fi
echo "  ✓ 11 sibling 仓齐全 + 10 工具齐"

# 端口 preflight: 上次跑没清的残留进程占着 5200 段端口就 kill。
# 只杀匹配已知后端进程名的进程, 不动用户其他 node 工作。
# Windows 上必须用 taskkill (kill -TERM 在 Git Bash 下杀不掉 native 进程)。
echo "  检查 9 端口 LISTENING 残留进程..."
for p in 5201 5204 5205 5206 5207 5211 5213 5214 5215; do
  pids=$(netstat -ano 2>/dev/null | awk -v port=":$p$" '$2 ~ port"$" && $4 == "LISTENING" {print $5}' | sort -u)
  for pid in $pids; do
    if [ -n "$pid" ] && [ "$pid" != "0" ]; then
      pname=$(powershell -NoProfile -Command "(Get-Process -Id $pid -ErrorAction SilentlyContinue).ProcessName" 2>/dev/null | tr -d '\r')
      case "$pname" in
        node|java|dotnet|ruby|Lab.AspNetCore|python|server)
              echo "    端口 :$p 被 $pid ($pname) 占用, taskkill /F"
              taskkill //F //PID "$pid" > /dev/null 2>&1 ;;
        *)    echo "    端口 :$p 被 $pid ($pname) 占用 — 不是已知后端, 不杀, 让用户决定";;
      esac
    fi
  done
done
sleep 1
echo "  ✓ 端口 preflight 完成"

# === 2. gen-shared (读 shared 仓 OpenAPI 生成各后端客户端代码) ===
echo ""
echo "=== [2/6] gen-shared (nextjs + springboot + rails + fastapi + go + django) ==="
# nextjs: npm run gen:shared — 读 ../lab-management-system-shared/generated/openapi/openapi.yaml
# springboot: bash scripts/gen-shared.sh — TypeSpec codegen（OpenAPI → Java client）;
#   DB schema 消费走 scripts/scaffold-entities.sh（DB-First, ADR-0025/0033, Flyway 已退役）
# rails: bash scripts/gen-shared.sh — api_manifest.json 生成（route_parity_test 消费）
# aspnetcore: NSwag 在 csproj build 时自动跑, 不需要单独 step
# fastapi/go/django: bash scripts/gen-shared.sh — 生成区 regen 先删后写 + FATAL-on-drift 护栏
#   （生成区均已 commit，正常零 diff；FATAL = 真漂移，先修再跑）
(cd "$NEXTJS_DIR" && npm run gen:shared 2>&1 | tail -3)
(cd "$SPRINGBOOT_DIR" && bash scripts/gen-shared.sh 2>&1 | tail -5)
(cd "$RAILS_DIR" && bash scripts/gen-shared.sh 2>&1 | tail -3)
(cd "$FASTAPI_DIR" && bash scripts/gen-shared.sh 2>&1 | tail -3)
(cd "$GO_DIR" && bash scripts/gen-shared.sh 2>&1 | tail -3)
(cd "$DJANGO_DIR" && bash scripts/gen-shared.sh 2>&1 | tail -3)

# === 3. 后台起 8 后端 ===
echo ""
echo "=== [3/6] 后台起 9 真后端 (lab=5200 段, conventions §6；共库 lab_dev；9=7 业务栈+rules M06/M04 域+print M06.F11 渲染) ==="
PIDS=()

# lab 家族 JWT 三件套 + TTL（别复用 saas 的 issuer/audience —— 7 后端 dev token
# 解码器只认自己家族的 claim, 跨家族 token 即 401）。
# JWT_TTL_SECONDS / JWT_REFRESH_TTL_SECONDS: aspnetcore/springboot fail-fast
# 必查（ADR-0019 家族 env 契约），缺它两个后端启动即崩（2026-09-13 healthcheck
# 连环实锤：先 TTL 后 REFRESH_TTL）。
# 注意 go 有意差异（lab 家族）：token 不带 aud claim（rails token_service L6-8），
# 不设 JWT_AUDIENCE——go 内联 env 单列，不含 AUDIENCE 键。
LAB_JWT_ENV="JWT_SIGNING_KEY=dev-key-32-bytes-minimum-length! JWT_ISSUER=lab-management-system JWT_AUDIENCE=lab-management-system-clients JWT_TTL_SECONDS=3600 JWT_REFRESH_TTL_SECONDS=604800"
LAB_GO_JWT_ENV="JWT_SIGNING_KEY=dev-key-32-bytes-minimum-length! JWT_ISSUER=lab-management-system JWT_TTL_SECONDS=3600 JWT_REFRESH_TTL_SECONDS=604800"

# CORS allowlist（契约值取 .env.example：nextjs/react/vue dev origin）。
# aspnetcore RequireCorsOrigins fail-fast（ADR-0019 禁 localhost 兜底指「不允许代码字面
# 默认」，显式 env 声明是正道）。
LAB_CORS_ENV="LAB_CORS_ALLOWED_ORIGINS=http://localhost:5201,http://localhost:5202,http://localhost:5203,http://localhost:5101"

# 恒真链 SSO env（真 IdP，conventions 满档收敛配方）：LAB_SAAS_BASE_URL 统一
# http://localhost:5101——7 后端必须同值（真/降级快照内容不同，混配=比对必红）。
# 需 saas IdP 5101 在跑且 saas_dev 已 seed（alice/dev123456 + client lab-management）。
# aspnetcore HttpSaasAuthClient 构造期 fail-fast（base/client-id/secret/default-tenant/
# service-client-id 缺一，首个 SSO 依赖请求 500，2026-09-29 live run 实锤）；
# springboot SaasAuthClient bean 创建即崩 + SsoBeansConfig @PostConstruct 校验服务账号
# 三件套（密码登录拉菜单快照走 serviceLogin）。
LAB_SSO_ENV="LAB_SAAS_BASE_URL=http://localhost:5101 LAB_SAAS_CLIENT_ID=lab-management LAB_SAAS_CLIENT_SECRET=lab-management-secret LAB_SAAS_DEFAULT_TENANT_ID=00000000-0000-0000-0000-000000000001 LAB_SAAS_SERVICE_USER=alice LAB_SAAS_SERVICE_PASSWORD=dev123456 LAB_SAAS_SERVICE_CLIENT_ID=lab-management"
LAB_RAILS_SSO_ENV="LAB_SAAS_BASE_URL=http://localhost:5101 LAB_SSO_LOGIN_URL=http://localhost:5101"

# 共库 PG（2026-10-12 人裁 dev/test=本机 127.0.0.1:54321，库 lab_dev，凭据
# postgres/postgres——rails .env / fastapi .env.local / nextjs .env.local 同源）。
# DB-First：schema/种子=lab_dev 存量（shared 迁移已应用），本脚本不 migrate。
LAB_PG_HOST="${LAB_PG_HOST:-127.0.0.1}"
LAB_PG_PORT="${LAB_PG_PORT:-54321}"
LAB_PG_PASSWORD="${LAB_PG_PASSWORD:-postgres}"
ASPNETCORE_PG_URL="Host=${LAB_PG_HOST};Port=${LAB_PG_PORT};Database=lab_dev;Username=postgres;Password=${LAB_PG_PASSWORD}"

# aspnetcore: SERVER_PORT shim 接线 + ASPNETCORE_URLS 双保险（dotnet run 默认
# launch profile 会带自己的 ASPNETCORE_URLS, 显式覆盖才稳）。恒 ef（LAB_DATA_PROVIDER
# key 已随 5.48 批删除）：真库直连上方 DATABASE_URL。
(cd "$ASPNETCORE_DIR" && nohup env $LAB_JWT_ENV $LAB_CORS_ENV $LAB_SSO_ENV SERVER_PORT=5204 ASPNETCORE_URLS="http://+:5204" \
  DATABASE_URL="$ASPNETCORE_PG_URL" \
  dotnet run --project src/Lab.AspNetCore.csproj >"$CT_ROOT/.runtime-logs/aspnetcore.log" 2>&1) & PIDS+=($!)

# springboot: SERVER_PORT relaxed binding。手起 DB 三件套缺一即 health 假活 DOWN
# （memory: springboot-manual-start-db-trio-env），DATABASE_URL+USER+PASSWORD+NAME 全给。
(cd "$SPRINGBOOT_DIR" && nohup env $LAB_JWT_ENV $LAB_CORS_ENV $LAB_SSO_ENV SERVER_PORT=5205 \
  DATABASE_URL="jdbc:postgresql://${LAB_PG_HOST}:${LAB_PG_PORT}/lab_dev" \
  DATABASE_USER=postgres DATABASE_PASSWORD="$LAB_PG_PASSWORD" DATABASE_NAME=lab_dev \
  mvn -q spring-boot:run >"$CT_ROOT/.runtime-logs/springboot.log" 2>&1) & PIDS+=($!)

# nextjs: dev script 已带 -p 5201（package.json）; .env.local 已有 DATABASE_URL
# （本机 54321/lab_dev）+ SAAS_IDP_URL（5101）。显式传 SAAS_IDP_URL 双保险——
# 恒真链密码登录内部 serviceLogin 拉菜单快照，7 后端 SSO base 必须同值。
(cd "$NEXTJS_DIR" && nohup env SAAS_IDP_URL="http://localhost:5101" npm run dev >"$CT_ROOT/.runtime-logs/nextjs.log" 2>&1) & PIDS+=($!)

# rails: dotenv-rails 在 development 加载仓根 .env（PG 五件套 -> 本机 lab_dev），
# 这里补家族统一 env：LAB_JWT_ENV（fail-fast 六键）+ CORS + SSO 真链（真 IdP 在位，
# 勿混黑洞）。bin/rails server 默认 RAILS_ENV=development。
(cd "$RAILS_DIR" && nohup env $LAB_JWT_ENV $LAB_CORS_ENV $LAB_RAILS_SSO_ENV \
  SERVER_PORT=5206 bundle exec rails server >"$CT_ROOT/.runtime-logs/rails.log" 2>&1) & PIDS+=($!)

# fastapi: settings fail-fast 无 dotenv —— set -a source .env.local 注入（DATABASE_URL
# 本机 54321/lab_dev + JWT 四件套 + SSO 5101 + SERVER_PORT=5207）。Windows proactor 坑：
# uvicorn 须 loop='asyncio:SelectorEventLoop'（memory: uvicorn-windows-proactor-accept-crash）。
# python 钉 anaconda 全局解释器绝对路径（家族约定依赖装全局 python；裸 `python` 会落到
# PATH 上另一个解释器 → ModuleNotFoundError: uvicorn，2026-12-22 saasp 实付）。
PY_EXE="${PY_EXE:-/c/ProgramData/anaconda3/python.exe}"
(cd "$FASTAPI_DIR" && set -a && . ./.env.local && set +a && \
  nohup env PYTHONPATH="$FASTAPI_DIR/src" SERVER_PORT=5207 \
  "$PY_EXE" -X utf8 -c "import os, uvicorn; uvicorn.run('lab_management_system_fastapi.app:app', host='127.0.0.1', port=int(os.environ['SERVER_PORT']), loop='asyncio:SelectorEventLoop')" \
  >"$CT_ROOT/.runtime-logs/fastapi.log" 2>&1) & PIDS+=($!)

# go: 无 dotenv —— 全 inline env。JWT 用 LAB_GO_JWT_ENV（无 AUDIENCE，家族有意差异）；
# SSO 真链 5101 + DATABASE_URL 本机 lab_dev（单串键，gorm 直读）。
# LAB_SSO_LOGIN_URL 单列：go fail-fast 无默认值（authorizeUrl 拼接用），漏了=authorize
# 路由 500 INTERNAL（2026-12-22 首航实锤，其余 6 后端不读此键）。
(cd "$GO_DIR" && nohup env $LAB_GO_JWT_ENV $LAB_SSO_ENV $LAB_CORS_ENV \
  LAB_SSO_LOGIN_URL="http://localhost:5101/sso" SERVER_PORT=5211 \
  DATABASE_URL="postgresql://postgres:${LAB_PG_PASSWORD}@${LAB_PG_HOST}:${LAB_PG_PORT}/lab_dev" \
  GOPROXY=goproxy.cn go run ./cmd/server >"$CT_ROOT/.runtime-logs/go.log" 2>&1) & PIDS+=($!)

# rules: 无 dotenv（npm run dev 自带 --env-file-if-exists=.env，环境变量优先）——
# 关键键全 inline（.env.example 同源）：共库 lab_dev + IdP 5101 + 家族 JWT 值
# （LAB_JWT_SECRET/LAB_JWT_ISSUER，与 fixture trace_env 同源）。探活=/healthz。
(cd "$RULES_DIR" && nohup env \
  SERVER_PORT=5214 \
  DATABASE_URL="postgresql://postgres:${LAB_PG_PASSWORD}@${LAB_PG_HOST}:${LAB_PG_PORT}/lab_dev" \
  SAAS_IDP_URL="http://localhost:5101" \
  LAB_SAAS_CLIENT_ID=lab-management \
  LAB_SAAS_SERVICE_USER=alice LAB_SAAS_SERVICE_PASSWORD=dev123456 LAB_SAAS_SERVICE_CLIENT_ID=lab-management \
  LAB_JWT_SECRET="dev-key-32-bytes-minimum-length!" LAB_JWT_ISSUER=lab-management-system \
  LAB_JWT_TTL_SECONDS=3600 LAB_JWT_REFRESH_TTL_SECONDS=604800 \
  npm run dev >"$CT_ROOT/.runtime-logs/rules.log" 2>&1) & PIDS+=($!)

# print: 独立 Spring 渲染服务（无 DB 纯渲染）。LAB_JWT_* 家族统一键（.env.example
# 同源）+ CORS fail-fast 无默认。SERVER_PORT relaxed binding → server.port=5215。
# 探活=/actuator/health（lab.md 值表）。
(cd "$PRINT_DIR" && nohup env \
  SERVER_PORT=5215 \
  LAB_JWT_SECRET="dev-key-32-bytes-minimum-length!" LAB_JWT_ISSUER=lab-management-system \
  LAB_CORS_ALLOWED_ORIGINS="http://localhost:5202,http://localhost:5203,http://localhost:5212,http://localhost:5208" \
  mvn -q spring-boot:run >"$CT_ROOT/.runtime-logs/print.log" 2>&1) & PIDS+=($!)

# django: settings fail-fast 无 dotenv —— set -a source .env.example 注入
# （dev 值全就位：本机 54321/lab_dev + IdP 5101 + 家族 JWT key + CORS 含 5213）。
# runserver 读 DB-First 家族库，不 migrate（schema SSOT=shared 迁移，禁 django 侧建表）。
# python 钉 anaconda 全局同 fastapi。
(cd "$DJANGO_DIR" && set -a && . ./.env.example && set +a && \
  nohup "$PY_EXE" -X utf8 manage.py runserver "127.0.0.1:5213" --noreload \
  >"$CT_ROOT/.runtime-logs/django.log" 2>&1) & PIDS+=($!)

cleanup() {
  echo ""
  echo "=== cleanup: kill ${#PIDS[@]} children + grandchildren ==="
  for p in "${PIDS[@]}"; do kill -TERM "$p" 2>/dev/null || true; done
  pkill -f Lab.AspNetCore      2>/dev/null || true
  pkill -f spring-boot:run     2>/dev/null || true
  pkill -f "next dev"          2>/dev/null || true
  pkill -f "next-server"       2>/dev/null || true
  pkill -f "rails server"      2>/dev/null || true
  pkill -f puma                2>/dev/null || true
  pkill -f uvicorn             2>/dev/null || true
  pkill -f "manage.py runserver" 2>/dev/null || true
  # go run 的子进程是临时编译二进制（%TEMP%\go-build*\server.exe），pkill 匹配不到 ——
  # 按端口清：7 个家族槽位上还在 LISTEN 的一律强杀（本脚本专用上下文，preflight 同款口径）。
  powershell -NoProfile -Command "
    foreach (\$p in 5201,5204,5205,5206,5207,5211,5213,5214,5215) {
      Get-NetTCPConnection -LocalPort \$p -State Listen -ErrorAction SilentlyContinue |
        ForEach-Object { Stop-Process -Id \$_.OwningProcess -Force -ErrorAction SilentlyContinue }
    }" > /dev/null 2>&1 || true
  sleep 2
}
trap cleanup EXIT INT TERM

# === 4. healthcheck (90s 串行, 与 ci.yml 同) ===
echo ""
echo "=== [4/6] healthcheck 9 后端 (90s 串行) ==="
healthcheck() {
  local name=$1 url=$2
  for i in $(seq 1 90); do
    if curl -sf -o /dev/null --max-time 2 "$url"; then
      echo "  ✓ $name up after ${i}s"
      return 0
    fi
    sleep 1
  done
  echo "  ✗ $name FAIL within 90s at $url" >&2
  echo "  --- $name log tail-30 ---" >&2
  tail -n 30 "$CT_ROOT/.runtime-logs/$name.log" >&2 || true
  return 1
}

healthcheck aspnetcore "http://localhost:5204/health"
healthcheck springboot "http://localhost:5205/actuator/health"
healthcheck nextjs     "http://localhost:5201/api/health"
healthcheck rails      "http://localhost:5206/health"
healthcheck fastapi    "http://localhost:5207/health"
healthcheck go         "http://localhost:5211/health"
healthcheck django     "http://localhost:5213/health"
healthcheck rules      "http://localhost:5214/healthz"
healthcheck print      "http://localhost:5215/actuator/health"

# === 5. live vitest ===
echo ""
echo "=== [5/6] live vitest ==="
echo "  CONTRACT_TARGETS=nextjs,aspnetcore,springboot,rails,fastapi,go,django（stack.json trace_env 全档）"
echo "  CONTRACT_RULES_TARGET=rules（M06/M04 域通道；不设=130 skip + receipts 无可用类别）"
echo "  CONTRACT_PRINT_TARGET=print（M06.F11 渲染通道；不设=10 skip 撞 skip=0 硬门）"
echo "  LAB_JWT_SECRET/LAB_JWT_ISSUER=lab-token fixture 同源密钥（trace_env 同值）"
# vitest 失败不中断 — contract-test 的目的是发现契约分叉, vitest failed 是结果不是故障。
# 由 [6/6] trace.json shape + L5 软告警统计覆盖率。
set +e
(
  cd "$CT_ROOT" && \
  CONTRACT_TARGETS="nextjs,aspnetcore,springboot,rails,fastapi,go,django" \
  CONTRACT_RULES_TARGET="rules" \
  CONTRACT_PRINT_TARGET="print" \
  LAB_JWT_SECRET="dev-key-32-bytes-minimum-length!" \
  LAB_JWT_ISSUER="lab-management-system" \
  TRACE_MAP=1 npx --no vitest run
)
VITEST_EXIT=$?
set -e
echo "  vitest exit: $VITEST_EXIT (non-zero = 发现契约分叉, 看 [6/6] trace.json 详情)"

# === 6. trace.json shape + L5 alignment + gate ===
echo ""
echo "=== [6/6] trace.json shape + L5 alignment + gate ==="

# 6a. trace.json shape 断言（lab 家族：mode=live + 声明靶面回填）
(
  cd "$CT_ROOT" && python - <<'PY'
import json, sys
d = json.load(open(".state/trace.json", encoding="utf-8"))
assert d.get("schema") == 1, f"schema={d.get('schema')!r}"
mode = d.get("mode")
targets = d.get("contract_targets", [])
non_inert = [t for t in d.get("tests", []) if not t.get("inert")]
fns = {fid for t in non_inert for fid in t.get("fns", [])}
if mode != "live":
    print(f"FAIL: trace mode={mode!r} 不是 live（probeLive 是否撞上后端中途崩溃？）")
    sys.exit(1)
if not targets:
    print("FAIL: contract_targets 为空")
    sys.exit(1)
print(f"  ✓ mode={mode!r} targets={targets}")
print(f"  ✓ {len(non_inert)} non-inert tests, {len(fns)} 个 fn ID")
PY
)

# 6b. L5 alignment
(cd "$SUITE_ROOT" && python scripts/checks/_alignment.py -p lab-management-system-contract-test)

# 6c. gate
(cd "$SUITE_ROOT" && python scripts/gate.py -p lab-management-system-contract-test)

echo ""
echo "=== 全部通过。Ctrl+C 或 exit 触发 cleanup。==="
