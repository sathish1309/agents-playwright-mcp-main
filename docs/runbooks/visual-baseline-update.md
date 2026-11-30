# Runbook: Visual Baseline Update

> **Ticket:** MARTECH-1429 — Execution Runbook
> **Status:** Draft, pending peer walk-through validation by a team member who was not
> the primary author (see MARTECH-1429 AC3).
> **Audience:** QA team, framework maintainer (approval gate).

## Purpose

`visual.yml` compares live screenshots against committed baseline PNGs
(`toHaveScreenshot()`). It runs on push to `develop`/`main`, nightly (`0 3 * * *`), and
on manual dispatch, executing `--project=visual --project=visual-mobile --grep
@visual-smoke`. When it fails, you must first decide whether the failure is
**intentional** (a real content/design change that makes the old baseline stale) or a
**regression** (an unintended visual break) — then, if intentional, regenerate the
baseline the one way this repository allows: inside Docker.

## Prerequisites

- Docker installed and running locally.
- Understanding of *why* baselines are Docker-only — the rationale is documented at the
  top of `scripts/update-baselines.sh` (font rendering and anti-aliasing differ across
  host OSes, so a host-generated baseline will not match CI), and in
  [`docs/adr/0004-docker-only-visual-baselines.md`](../adr/0004-docker-only-visual-baselines.md).

## Step-by-step

1. **Open the failing run's artifact** — `visual-report-<run_id>` includes both
   `playwright-report/` and `test-results/` (retained 7 days), so you can see the actual
   diff image (expected vs. actual vs. diff) Playwright generates on a screenshot
   mismatch. There is no per-site suffix — this workflow runs a single site.
2. **Decide: intentional or regression?**
   - **Intentional** — a deliberate content/design change shipped (new hero banner,
     copy update, nav restructure) and the diff matches that change exactly.
   - **Regression** — the diff shows something *unintended* (a broken layout, a missing
     element, a consent banner that didn't dismiss). Do **not** update baselines for a
     regression — fix the underlying bug first, then re-run to confirm the *original*
     baseline now passes.
3. **If intentional, regenerate baselines in Docker — never locally:**
   ```bash
   npm run visual:update-baselines
   # or, scoped to fewer tests:
   npm run visual:update-baselines -- --grep @visual-smoke
   ```
   This runs `scripts/update-baselines.sh`, which pulls
   `mcr.microsoft.com/playwright:v1.61.1-noble` (the exact image CI itself uses) and runs
   `npm ci && npx bddgen && npx playwright test --project=visual --project=visual-mobile
   --update-snapshots` inside it. **Never** run `--update-snapshots` on a bare local
   Playwright install — a baseline captured on your host OS/font environment will not
   match what CI compares against later (this is the entire reason for the ADR).
4. **Commit the new baselines with the guard bypass:**
   ```bash
   ALLOW_SNAPSHOT_UPDATE=1 git commit -m "chore(visual): update baselines"
   ```
   The pre-commit hook's **snapshot-update guard** inspects staged
   `visual-baselines/*.png` files with `git diff --cached` and blocks the commit unless
   `ALLOW_SNAPSHOT_UPDATE=1` is set. (The guard is implemented inline in
   `.husky/pre-commit`, not by the `check_baseline_origin` MCP tool — that tool exists
   at `scripts/mcp/tools/check-baseline-origin.js` and performs the same check on
   demand, but the hook does not call it.) It's an imperfect proxy signal for "this was
   Docker-generated," not a cryptographic guarantee, so use it honestly: only set it
   right after step 3, never as a routine habit to silence the guard.
5. **Who approves the PR:** the designated framework maintainer (see
   `docs/governance.md`, stub pending MARTECH-1432) reviews baseline-update PRs
   specifically for "does this diff match an actual, known content change" — not just
   "do the pixels match now."
6. **Soft-fail toggle** (`VISUAL_SOFT_FAIL`) — a GitHub Actions repo **variable** (not a
   secret), read only by `visual.yml`:
   ```yaml
   continue-on-error: ${{ vars.VISUAL_SOFT_FAIL == 'true' }}
   ```
   Set via **GitHub → Settings → Variables → Actions → `VISUAL_SOFT_FAIL=true`**. This
   is intended for a temporary baseline-stabilization period (the workflow's own comment
   suggests ~4 weeks) — it does **not** relax the Docker-only rule; those are separate,
   unrelated concerns. Unset it (or set to anything other than `'true'`) once baselines
   are stable. Enabling/disabling this variable requires the same Tech Lead sign-off as
   any other pipeline-gate change (see `emergency-pipeline-bypass.md`).

## Expected outputs

- A PR containing only regenerated `visual-baselines/*.png` files (no unrelated code
  changes) with a description of *why* each changed baseline is expected.
- A green `visual.yml` run against the new baselines.

## Escalation contacts

- Baseline-approval sign-off: the designated framework maintainer (`docs/governance.md`).
- `VISUAL_SOFT_FAIL` enable/disable: Tech Lead (Mat or Uday) — same sign-off bar as any
  other pipeline-gate change.
