#!/usr/bin/env bash
# Builds a ready-to-upload folder for shared hosting: deploy/public_html
#
#   ./build-deploy.sh                 -> site at the domain root   (https://example.uz/)
#   APP_BASE=/Appetit/ ./build-deploy.sh -> site in a sub-folder   (https://example.uz/Appetit/)
#
# Upload the CONTENTS of deploy/public_html into that folder on the hosting
# (including the hidden .htaccess files), then fill in api/config.php.
set -euo pipefail
cd "$(dirname "$0")"
BASE="${APP_BASE:-/}"
BASE="/${BASE#/}"; BASE="${BASE%/}/"          # normalise to /x/ or /
(cd frontend && npm ci && APP_BASE="$BASE" npm run build)
rm -rf deploy && mkdir -p deploy/public_html deploy/database
cp -a frontend/dist/. deploy/public_html/
cp -a backend/api deploy/public_html/api
rm -f deploy/public_html/api/config.php
find deploy/public_html/api/uploads -mindepth 1 ! -name .htaccess ! -name .gitkeep -exec rm -rf {} + 2>/dev/null || true
# the SPA fallback must point inside the sub-folder
sed -i "s|^  RewriteEngine On$|  RewriteEngine On\n  RewriteBase ${BASE}|" deploy/public_html/.htaccess
cp database/schema.sql database/seed.sql deploy/database/
# the API installs itself from api/database (auto_install), never served to visitors
mkdir -p deploy/public_html/api/database/pgsql
cp database/schema.sql database/seed.sql deploy/public_html/api/database/
cp database/pgsql/schema.sql deploy/public_html/api/database/pgsql/
printf 'Require all denied\n' > deploy/public_html/api/database/.htaccess
echo "Tayyor: deploy/public_html  (sayt manzili: ${BASE})"
