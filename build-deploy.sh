#!/usr/bin/env bash
# Builds a ready-to-upload folder for shared hosting: deploy/public_html
set -euo pipefail
cd "$(dirname "$0")"
(cd frontend && npm ci && npm run build)
rm -rf deploy && mkdir -p deploy/public_html
cp -a frontend/dist/. deploy/public_html/
cp -a backend/api deploy/public_html/api
rm -f deploy/public_html/api/config.php
find deploy/public_html/api/uploads -mindepth 1 ! -name .htaccess ! -name .gitkeep -exec rm -rf {} + 2>/dev/null || true
cp database/*.sql deploy/
echo "Tayyor: deploy/public_html  (+ deploy/*.sql bazaga import qilish uchun)"
