#!/usr/bin/env bash

set -Eeuo pipefail

# Photo Web 云服务器部署脚本。
# 默认值与当前服务器保持一致，也可以通过同名环境变量覆盖：
#   FRONTEND_DIR=/var/www/photo-web
#   BACKEND_JAR=/opt/photo-web/backend/target/photo-web-api-1.0.0.jar
#   SERVICE_NAME=photo-web
#   HEALTH_URL=http://127.0.0.1:8080/api/health

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="${FRONTEND_DIR:-/var/www/photo-web}"
BACKEND_JAR="${BACKEND_JAR:-/opt/photo-web/backend/target/photo-web-api-1.0.0.jar}"
SERVICE_NAME="${SERVICE_NAME:-photo-web}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:8080/api/health}"
PULL_CODE=1
SKIP_TESTS=0

usage() {
    cat <<'EOF'
用法：./deploy.sh [选项]

选项：
  --no-pull       不执行 git pull，直接部署当前代码
  --skip-tests    Maven 构建时跳过测试
  -h, --help      显示帮助

环境变量：
  FRONTEND_DIR    Nginx 前端目录，默认 /var/www/photo-web
  BACKEND_JAR     systemd 实际运行的 JAR，默认
                  /opt/photo-web/backend/target/photo-web-api-1.0.0.jar
  SERVICE_NAME    systemd 服务名，默认 photo-web
  HEALTH_URL      后端健康检查地址

示例：
  ./deploy.sh
  ./deploy.sh --no-pull
  SERVICE_NAME=photo-web-prod ./deploy.sh
EOF
}

while (($#)); do
    case "$1" in
        --no-pull) PULL_CODE=0 ;;
        --skip-tests) SKIP_TESTS=1 ;;
        -h|--help) usage; exit 0 ;;
        *) printf '未知选项：%s\n\n' "$1" >&2; usage >&2; exit 2 ;;
    esac
    shift
done

log() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
fail() { printf '\n\033[1;31m部署失败：%s\033[0m\n' "$*" >&2; exit 1; }

on_error() {
    local exit_code=$?
    printf '\n\033[1;31m部署在第 %s 行失败（退出码 %s）。\033[0m\n' "${BASH_LINENO[0]}" "$exit_code" >&2
    exit "$exit_code"
}
trap on_error ERR

run_root() {
    if ((EUID == 0)); then
        "$@"
    else
        sudo "$@"
    fi
}

for command in git mvn curl systemctl nginx; do
    command -v "$command" >/dev/null 2>&1 || fail "缺少命令：$command"
done

cd "$PROJECT_DIR"
[[ -d .git ]] || fail "$PROJECT_DIR 不是 Git 仓库"
[[ -d film-gallery && -f backend/pom.xml ]] || fail "项目结构不完整"

if ! git diff --quiet || ! git diff --cached --quiet; then
    fail "存在未提交的已跟踪文件修改，请先提交或使用干净的部署目录"
fi

BRANCH="$(git branch --show-current)"
[[ -n "$BRANCH" ]] || fail "当前处于 detached HEAD，请先切换到要部署的分支"

if ((PULL_CODE)); then
    log "拉取分支 $BRANCH 的最新代码"
    git rev-parse --abbrev-ref --symbolic-full-name '@{upstream}' >/dev/null 2>&1 \
        || fail "分支 $BRANCH 没有上游分支，请先执行 git push -u"
    git pull --ff-only
fi

COMMIT="$(git rev-parse --short HEAD)"
log "构建后端（提交 $COMMIT）"
if ((SKIP_TESTS)); then
    mvn -f backend/pom.xml clean package -DskipTests
else
    mvn -f backend/pom.xml clean package
fi

ARTIFACT="$PROJECT_DIR/backend/target/photo-web-api-1.0.0.jar"
[[ -f "$ARTIFACT" ]] || fail "未找到构建产物：$ARTIFACT"

log "部署前端到 $FRONTEND_DIR"
run_root install -d -m 0755 "$FRONTEND_DIR"
run_root cp -a "$PROJECT_DIR/film-gallery/." "$FRONTEND_DIR/"

log "部署后端到 $BACKEND_JAR"
JAR_DIR="$(dirname -- "$BACKEND_JAR")"
BACKUP_JAR="${BACKEND_JAR}.bak"
NEW_JAR="${BACKEND_JAR}.new"
run_root install -d -m 0755 "$JAR_DIR"
if run_root test -f "$BACKEND_JAR"; then
    run_root cp -a "$BACKEND_JAR" "$BACKUP_JAR"
fi
run_root install -m 0644 "$ARTIFACT" "$NEW_JAR"
run_root mv -f "$NEW_JAR" "$BACKEND_JAR"

log "检查 Nginx 配置并重启服务"
run_root nginx -t
if ! run_root systemctl restart "$SERVICE_NAME"; then
    if run_root test -f "$BACKUP_JAR"; then
        printf '服务启动失败，正在恢复上一个 JAR…\n' >&2
        run_root cp -a "$BACKUP_JAR" "$BACKEND_JAR"
        run_root systemctl restart "$SERVICE_NAME" || true
    fi
    fail "$SERVICE_NAME 重启失败"
fi
run_root systemctl reload nginx

log "等待后端健康检查"
HEALTHY=0
for _ in {1..20}; do
    if curl --fail --silent "$HEALTH_URL" >/dev/null; then
        HEALTHY=1
        break
    fi
    sleep 1
done

if ((HEALTHY == 0)); then
    run_root systemctl status "$SERVICE_NAME" --no-pager || true
    fail "健康检查超时：$HEALTH_URL"
fi

printf '\n\033[1;32m部署完成！\033[0m 分支：%s，提交：%s\n' "$BRANCH" "$COMMIT"
printf '前端目录：%s\n后端服务：%s\n健康检查：%s\n' "$FRONTEND_DIR" "$SERVICE_NAME" "$HEALTH_URL"
