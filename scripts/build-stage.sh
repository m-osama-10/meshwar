#!/usr/bin/env bash
# Rebuilds .zcode-site/stage from scratch for the Meshwar site.
# Next.js standalone output + runtime assets (db migrations, seed images, public).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."   # talla project root

STAGE=".zcode-site/stage"

# 1. Fresh build
rm -rf "$STAGE"
npm run build

# 2. Assemble the stage (the stage root becomes /app in the cloud)
mkdir -p "$STAGE/.next"
cp -r .next/standalone/. "$STAGE"/                       # server.js + traced node_modules + .next server
cp -r .next/static "$STAGE/.next/static"                 # client chunks (not included in standalone)
cp -r public "$STAGE/public"
cp -r db "$STAGE/db"                                     # migrations + seed images (read at runtime)
rm -f "$STAGE/.env"                                      # never package secrets (Next standalone trace may pull it in)

# 3. start.sh (env + boot config). Secrets are injected from the local
#    .env/.env.local at BUILD time — never hardcoded in git.
SESSION_SECRET_BUILD="$(grep -E '^SESSION_SECRET=' .env.local .env 2>/dev/null | tail -1 | cut -d= -f2-)"
SEED_ADMIN_PASSWORD_BUILD="$(grep -E '^SEED_ADMIN_PASSWORD=' .env.local .env 2>/dev/null | tail -1 | cut -d= -f2-)"
cat > "$STAGE/start.sh" <<EOF
#!/usr/bin/env bash
# ZCode Sites start.sh — Meshwar (Next.js standalone + embedded PGlite)
set -euo pipefail
cd "\$(dirname "\${BASH_SOURCE[0]}")"

export NODE_ENV=production
export PORT="\${PORT:-3000}"
export HOST=0.0.0.0 HOSTNAME=0.0.0.0
export NODE_OPTIONS="\${NODE_OPTIONS:---max-old-space-size=768}"
export DATA_DIR="\${DATA_DIR:-\$PWD/data}"
mkdir -p "\$DATA_DIR"

# Embedded PostgreSQL (auto-migrated + seeded on first boot) and
# local image storage live under DATA_DIR.
export TALLA_DB_DIR="\$DATA_DIR/db"
export TALLA_STORAGE_DIR="\$DATA_DIR/uploads"

# Runtime configuration (no external services configured yet).
export SITE_URL=https://meshwar-rmh7.zai-ai.site
export NEXT_PUBLIC_SITE_URL=https://meshwar-rmh7.zai-ai.site
export SESSION_SECRET='${SESSION_SECRET_BUILD}'
export SEED_ADMIN_PASSWORD='${SEED_ADMIN_PASSWORD_BUILD}'
export PAYMOB_TEST_MODE=true
export EMAIL_FROM="Meshwar <orders@meshwar.eg>"

exec node server.js
EOF
chmod +x "$STAGE/start.sh"

echo "stage ready: $STAGE"
du -sh "$STAGE"
