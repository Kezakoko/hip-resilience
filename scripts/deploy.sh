#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="articulate-bulwark-km2sj"
SERVICE_NAME="hip-resilience"
REGION="europe-west2"

echo "▶ [1/4] Vérification des dépendances de build..."
if [ ! -x "./node_modules/.bin/vite" ] || [ ! -x "./node_modules/.bin/tsc" ]; then
  npm install --no-audit --no-fund
fi

echo "▶ [2/4] Compilation TypeScript & Vite + vérification serveur..."
npm run build
node --check server.js

echo "▶ [3/4] Allègement du bundle pour Cloud Run (< 2 Mo)..."
npm prune --omit=dev --no-audit --no-fund

echo "▶ [4/4] Déploiement sur Google Cloud Run (${SERVICE_NAME} · ${REGION})..."
BILLING_FLAG=()
if [ -n "${CLOUDSDK_AUTH_ACCESS_TOKEN:-}${CLOUDSDK_AUTH_ACCESS_TOKEN_FILE:-}" ]; then
  BILLING_FLAG=(--billing-project="${PROJECT_ID}")
fi

CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  "${BILLING_FLAG[@]}" \
  --source . \
  --no-build \
  --base-image=nodejs24 \
  --run-upload \
  --region="${REGION}" \
  --allow-unauthenticated \
  --max=1 \
  --no-cpu-boost \
  --labels=managed-by=antigravity \
  --quiet

echo "✓ Déploiement terminé : https://hip-resilience-513036157039.europe-west2.run.app"
