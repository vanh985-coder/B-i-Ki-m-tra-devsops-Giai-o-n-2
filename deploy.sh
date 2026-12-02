#!/usr/bin/env bash
# Deploy có verify + rollback. Dùng chung cho chạy tay và GitHub Actions.
# Cách dùng: ./deploy.sh [tag]   (mặc định: git short SHA hoặc timestamp)
set -euo pipefail

PROJECT=ai5gd2n08
PORT=18092
cd "$(dirname "$0")"

[ -f .env ] || { echo "Thiếu file .env (copy từ .env.example)"; exit 1; }

NEW_TAG="${1:-$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M%S)}"
PREV_TAG="$(cat .last_good_tag 2>/dev/null || true)"
echo "Deploy tag=$NEW_TAG (tag tốt trước đó: ${PREV_TAG:-none})"

APP_TAG="$NEW_TAG" docker compose -p "$PROJECT" build app
APP_TAG="$NEW_TAG" docker compose -p "$PROJECT" up -d

verify() {
  curl -fsS "http://127.0.0.1:${PORT}/api/health" >/dev/null &&
  curl -fsS "http://127.0.0.1:${PORT}/api/db-check" >/dev/null
}

for i in $(seq 1 20); do
  if verify; then
    echo "$NEW_TAG" > .last_good_tag
    echo "VERIFY OK – tag $NEW_TAG"
    exit 0
  fi
  sleep 3
done

echo "VERIFY FAIL – tag $NEW_TAG"
docker compose -p "$PROJECT" logs --tail=50 app proxy || true

if [ -n "$PREV_TAG" ]; then
  echo "Rollback về $PREV_TAG"
  APP_TAG="$PREV_TAG" docker compose -p "$PROJECT" up -d app proxy
  sleep 5
  verify && echo "ROLLBACK OK" || echo "ROLLBACK cũng lỗi – cần xử lý tay"
fi
exit 1
