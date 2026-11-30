#!/usr/bin/env bash
#
# update-baselines.sh
#
# Regenerate visual baselines INSIDE the official Playwright Docker image.
# Baselines MUST be generated in Docker so screenshots are pixel-consistent with
# CI (font rendering and anti-aliasing differ across host OSes). Never generate
# or commit baselines from a local host run.
#
# The image tag is pinned to match .github/workflows/*.yml and the @playwright/test
# version declared in package.json.
#
# Usage:
#   npm run visual:update-baselines            # update all @visual / @visual-mobile baselines
#   npm run visual:update-baselines -- --grep @visual-smoke   # update a subset
#
# After this completes, commit the regenerated PNGs with the snapshot guard bypass:
#   ALLOW_SNAPSHOT_UPDATE=1 git commit ...
#
set -euo pipefail

IMAGE="mcr.microsoft.com/playwright:v1.61.1-noble"

echo "[update-baselines] Regenerating visual baselines inside ${IMAGE} ..."

docker run --rm --ipc=host \
  -v "$(pwd)":/work -w /work \
  -e CI=true \
  "${IMAGE}" \
  bash -c "npm ci && npx bddgen && npx playwright test --project=visual --project=visual-mobile --update-snapshots $*"

echo ""
echo "[update-baselines] Done. Baselines were generated in Docker."
echo "[update-baselines] To commit them, run:"
echo "    ALLOW_SNAPSHOT_UPDATE=1 git commit -m \"chore(visual): update baselines\""
