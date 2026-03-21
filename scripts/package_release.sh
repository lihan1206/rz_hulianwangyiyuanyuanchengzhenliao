#!/bin/zsh
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date '+%Y%m%d_%H%M%S')"
RELEASE_ROOT="$ROOT_DIR/release"
PACKAGE_NAME="互联网医院远程诊疗系统"
STAGE_DIR="$RELEASE_ROOT/${PACKAGE_NAME}_$STAMP"
ARCHIVE_PATH="${STAGE_DIR}.tar.gz"

mkdir -p "$STAGE_DIR/backend" "$STAGE_DIR/frontend" "$STAGE_DIR/backend/uploads"

copy_if_exists() {
  local src="$1"
  local dest="$2"
  if [[ -e "$src" ]]; then
    cp -R "$src" "$dest"
  fi
}

# Root runtime files
copy_if_exists "$ROOT_DIR/README.md" "$STAGE_DIR/"
copy_if_exists "$ROOT_DIR/docker-compose.yml" "$STAGE_DIR/"

# Backend runtime files
copy_if_exists "$ROOT_DIR/backend/Dockerfile" "$STAGE_DIR/backend/"
copy_if_exists "$ROOT_DIR/backend/requirements.txt" "$STAGE_DIR/backend/"
copy_if_exists "$ROOT_DIR/backend/.dockerignore" "$STAGE_DIR/backend/"
copy_if_exists "$ROOT_DIR/backend/app" "$STAGE_DIR/backend/"
copy_if_exists "$ROOT_DIR/backend/uploads/.gitkeep" "$STAGE_DIR/backend/uploads/"

# Frontend runtime files
copy_if_exists "$ROOT_DIR/frontend/Dockerfile" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/nginx.conf" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/package.json" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/package-lock.json" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/index.html" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/.dockerignore" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/src" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/tsconfig.json" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/tsconfig.app.json" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/tsconfig.node.json" "$STAGE_DIR/frontend/"
copy_if_exists "$ROOT_DIR/frontend/vite.config.ts" "$STAGE_DIR/frontend/"

if [[ -d "$ROOT_DIR/frontend/public" ]] && [[ -n "$(find "$ROOT_DIR/frontend/public" -mindepth 1 -print -quit 2>/dev/null)" ]]; then
  copy_if_exists "$ROOT_DIR/frontend/public" "$STAGE_DIR/frontend/"
fi

# Defensive cleanup inside the staged package
find "$STAGE_DIR" \
  \( -name 'node_modules' -o -name 'dist' -o -name 'build' -o -name 'target' -o -name '.git' -o -name '.venv' -o -name 'venv' -o -name '__pycache__' -o -name '.pytest_cache' -o -name '.mypy_cache' -o -name '.ruff_cache' -o -name '.tox' -o -name '.nox' -o -name 'coverage' -o -name 'htmlcov' -o -name 'tests' -o -name 'test' -o -name '__tests__' -o -name 'spec' -o -name 'e2e' -o -name 'playwright-report' -o -name 'cypress' \) \
  -prune -exec rm -rf {} +

find "$STAGE_DIR" \
  \( -name '*.pyc' -o -name '*.pyo' -o -name '.coverage' -o -name '*.tsbuildinfo' -o -name 'vite.config.js' -o -name 'vite.config.d.ts' -o -name '.DS_Store' -o -name 'pytest.ini' -o -name 'conftest.py' -o -name 'jest.config.*' -o -name 'vitest.config.*' -o -name 'playwright.config.*' -o -name 'cypress.config.*' -o -name '*smoke*' -o -name '*e2e*' -o -name '*playwright*' -o -name '*cypress*' -o -name '*jest*' -o -name '*vitest*' -o -name '*pytest*' \) \
  -type f -delete

tar -czf "$ARCHIVE_PATH" -C "$RELEASE_ROOT" "$(basename "$STAGE_DIR")"

echo "Release directory: $STAGE_DIR"
echo "Release archive: $ARCHIVE_PATH"
