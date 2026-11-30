# Runbook: Smoke Failure Triage

> **Ticket:** MARTECH-1429 — Execution Runbook
> **Status:** Draft, pending peer walk-through validation by a team member who was not
> the primary author (see MARTECH-1429 AC3).
> **Audience:** QA team, on-call engineer, anyone whose PR failed a smoke check.

## Purpose

`smoke.yml` runs on every push/PR to `main`/`develop` and is the fastest, most
frequently seen signal in this repository. This runbook walks through reading a failed
run, opening the trace, and deciding whether it's a real regression, a flake, or an
environment issue.

## Prerequisites

- Read access to the repository's GitHub Actions tab.
- A Playwright-compatible browser or the [Playwright Trace Viewer](https://trace.playwright.dev/)
  to open `.zip` trace files.

## Step-by-step

1. **Open the failed run.** GitHub → **Actions** → **Smoke Tests** workflow → the failed
   run. Note the event that triggered it (`push`, `pull_request`, or `workflow_dispatch`)
   — this matters for the notification behavior in step 2.
2. **Identify which step failed.** `smoke.yml` has a **single job**, `smoke` (runner
   `arc-martech-dev`) — there is no job matrix and no separate `prechecks`/`notify` job.
   Its steps run in this order:
   - **Static checks** — `npm run lint` (ESLint), `npm run lint:scenarios`,
     `npm run test:mcp`, `npm run test:fixtures`. A failure here is **always a real code
     problem**, never a flake — these are static checks and fast unit/integration tests,
     not browser automation.
   - **`npx bddgen`** — regenerates `.feature` → test files. A failure here usually means
     malformed Gherkin or a missing step definition.
   - **Functional smoke** — `npx playwright test --project=functional --grep "@smoke"`.
   - **API** — `npx playwright test --project=api`. Note this runs in the smoke workflow
     too, so a red "Smoke Tests" run is not necessarily a UI failure.
   - **Reporting** — PII scrub, artifact upload, then the email and Teams steps, both
     gated on `if: always() && github.event_name != 'pull_request'`. If your run was
     PR-triggered, there is **no** Teams/email alert for it — the only signal is the PR's
     own status check. Don't wait for a Teams message that will never arrive.
3. **If a static-check step failed**, open that step's log directly — it names the exact
   ESLint rule, the scenario file that failed `lint:scenarios`, or the specific
   MCP/fixture test that broke. Fix the code, don't investigate further here.
4. **If a Playwright step failed**, download the run's artifact
   `smoke-report-<run_id>` (the full `playwright-report/`, retained 3 days). There is no
   separate summary artifact and no per-site suffix — this workflow runs a single site.
   Open `playwright-report/index.html` locally, or extract the failing test's trace
   `.zip` and open it at [trace.playwright.dev](https://trace.playwright.dev/) — the
   trace shows the DOM snapshot, network calls, and console at the exact point of
   failure. `playwright-report/environment.txt` records which `TEST_ENV` the run used.
5. **Special case — `features/ui/search-bar-url-handling.feature`:** this scenario
   exercises the live Techno search experience (there is no synthetic/staging double
   for the Algolia search widget). If only this scenario is red, check whether the live
   site's search UI or "no results" copy changed before assuming a code regression in
   this repo. Which host it hits depends on the run's `BASE_URL`/`TEST_ENV`, which
   default to `https://demowebshop.tricentis.com` / `stage` unless the `environment`
   `workflow_dispatch` input or the `BASE_URL`/`TEST_ENV` repo variables override them.
6. **Categorize the root cause:** (the `diagnose_test_failure` MCP tool can suggest a
   category automatically from `playwright-report/results.json` — it maps onto exactly
   the four labels below)
   - **Selector change** — an element's locator no longer matches (renamed class, moved
     component). Fix: update the step/page-object locator.
   - **Environment issue** — the target site or AEM tier was down/slow. Fix: re-run the
     job (Actions → failed run → **Re-run jobs**); no code change needed.
   - **Data change** — content/data the scenario depends on (a SKU, a nav label) changed
     upstream. Fix: update the relevant module under `fixtures/test-data/`, never
     hardcode a replacement value in the step file.
   - **CI flakiness** — the same test passes on a plain re-run with no code/data change.
     Note: `playwright.config.js` already retries failed tests up to 2 times in CI
     (`retries: process.env.CI ? 2 : 0`), so a failure in the report already reflects a
     test that failed on *every* attempt within that run — genuine flake here usually
     means it's inconsistent *across* separate runs, not within one.
7. **If it's a real regression**, open a bug (or fix it directly if trivial and within
   task scope — see `docs/governance.md`'s framework change process once MARTECH-1432
   lands for what counts as "framework-level").

## Expected outputs

- A clear root-cause category (selector / environment / data / flake) recorded on the
  PR or bug ticket.
- Either a code fix, a data fix, or a documented "re-ran, passed, flake" note — never a
  silent re-run with no explanation.

## Escalation contacts

- Framework-level questions: raise in the team's Teams channel the same day
  (`docs/governance.md` exists but is still a stub — its escalation-path section isn't
  written yet) — don't hold it for standup.
- If the live-site search UI genuinely changed (step 5), that's a product/marketing
  change, not a framework bug — flag it to the QA Lead rather than debugging further.
