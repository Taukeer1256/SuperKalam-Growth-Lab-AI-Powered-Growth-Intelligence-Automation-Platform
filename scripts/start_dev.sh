#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Starting FastAPI backend on http://localhost:8000 ..."
(
  cd "$ROOT_DIR/backend"
  source .venv/bin/activate
  uvicorn app.main:app --host 127.0.0.1 --port 8000
) &
BACK_PID=$!

trap 'kill $BACK_PID 2>/dev/null || true' EXIT

echo "Starting Next.js frontend on http://localhost:3000 ..."
cd "$ROOT_DIR/frontend"
npm run dev
