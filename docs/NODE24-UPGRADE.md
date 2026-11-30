# Node 24 / Playwright 1.61 Upgrade — Follow-up Steps

This repo was migrated off the Node 20 pin onto **Node 24.18.0** with
**Playwright 1.61.1** and **playwright-bdd 9**. The historical "Node 24 silently
hangs the runner" problem was specific to Playwright 1.52 and is resolved by this
upgrade.

Commits: `f03d65c` (deps + CI), `ea8c688` (husky hook).

## Already verified (Node 24.18.0)

- `npx bddgen` — clean (after the playwright-bdd v9 migration, below)
- `npm run lint`, `npm run lint:scenarios` — pass
- `npm run test:mcp` — 45/45 pass
- Live smoke against `https://demowebshop.tricentis.com/en-us/home/` — pass (real
  Chromium, no hang). Run with a temporary `@smoke` feature that was deleted
  afterwards.

## playwright-bdd v9 migration note

`defineBddConfig()` no longer accepts `importTestFrom`. The fixtures entry file is
now listed in the `steps` glob instead:

```js
// playwright.config.js
const testDir = defineBddConfig({
  features: 'features/**/*.feature',
  steps: ['steps/**/*.steps.js', 'fixtures/index.js'],
});
```

## Remaining manual steps

### 1. Regenerate visual baselines (requires Docker — NOT done)

Baselines MUST be generated inside the pinned Playwright Docker image so font
rendering / anti-aliasing match CI. The 1.52 → 1.61 browser engine bump WILL
shift pixels, so existing baselines will fail until regenerated.

```bash
# On a Docker-capable host (Docker is not installed on the current Windows machine):
npm run visual:update-baselines
# then commit the regenerated PNGs with the snapshot guard bypass:
ALLOW_SNAPSHOT_UPDATE=1 git commit -m "chore(visual): update baselines for Playwright 1.61.1"
```

The image tag (`mcr.microsoft.com/playwright:v1.61.1-noble`) is already updated in
`scripts/update-baselines.sh` and the CI workflows.

### 2. Verify nodemailer v9 (CI email reports)

`nodemailer` was bumped 6 → 9 (major). It is used by `scripts/send-report-email.js`
in the regression and visual workflows. Confirm the transport/sendMail API still
matches v9 before relying on CI email reports — easiest check is a dry run of that
script with the SMTP_* env vars set.

### 3. Run a full smoke / regression in CI

Local verification used a throwaway feature file because this branch carries no
`.feature` content. The real coverage runs in CI (`smoke.yml`, `regression.yml`)
on a branch that has features, now on the `v1.61.1-noble` container.

## What changed (reference)

| Item | From | To |
| --- | --- | --- |
| `engines.node` | `20.x` | `24.x` |
| `@playwright/test` / `playwright` | `1.52.0` | `1.61.1` |
| `playwright-bdd` | `^7` | `^9` |
| `@types/node` | — | `^24` |
| CI Docker image (smoke/visual/regression + baselines) | `v1.52.0-noble` | `v1.61.1-noble` |
| `setup-node` (smoke.yml, pages.yml) | `20` | `24` |
| husky pre-commit | legacy `husky.sh` shim | shim removed (v10-ready) |

## Rollback

Revert `f03d65c` and `ea8c688`, then `npm ci` on a Node 20 host. The pre-upgrade
state ran Playwright 1.52.0 on Node 20.x.
