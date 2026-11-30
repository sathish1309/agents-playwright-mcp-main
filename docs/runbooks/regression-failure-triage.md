# Runbook: Regression Failure Triage

> **Ticket:** MARTECH-1429 — Execution Runbook
> **Status:** Draft, pending peer walk-through validation by a team member who was not
> the primary author (see MARTECH-1429 AC3).
> **Audience:** QA team, on-call engineer.

## Purpose

`regression.yml` runs nightly (`0 2 * * *`) and on manual dispatch. Unlike smoke, it has
no PR to attach a status check to — the MS Teams alert and email report are the primary
signal. This runbook covers reading that alert, opening the GitHub Pages report, and
distinguishing API failures from UI failures.

## Prerequisites

- Access to the team's MS Teams channel that receives CI notifications.
- Read access to the GitHub Pages report (`PAGES_URL` repo variable).

## Step-by-step

1. **Read the Teams alert.** Unlike smoke, `regression.yml`'s email and Teams steps are
   gated only on `if: always()` — not on the event type — so every run notifies. The
   card is produced by `npm run teams:notify`
   (`scripts/execution-summary.js` then `scripts/sendToTeams.js`).
   > **Known limitation:** if the classic Teams "Incoming Webhook" Connector has been
   > migrated to the Teams **Workflows** app (required — classic Connectors were retired
   > by Microsoft; see `docs/github-setup.md` §7c), action buttons on the card will
   > **not** render — Workflows-app webhooks don't support `MessageCard` action buttons.
   > The run URL is still in the email report and the GitHub Pages dashboard; use one of
   > those to navigate instead of looking for a button in Teams.
2. **Open the GitHub Pages report** at the `PAGES_URL` repo variable (passed to both the
   email and Teams steps). `scripts/build-report-index.js` publishes per-day aggregator
   pages under `reports/<date>/` and a Chart.js pass-rate-over-time dashboard under
   `trends/<suite-slug>/`; an individual run's directory is named
   `<date>-<suite-slug>-<run_id>` (e.g. `2026-08-31-regression-tests-123456`).
3. **Work out which step failed** — `regression.yml` has a **single job**, `regression`
   (runner `arc-martech-dev`), not separate functional/API jobs:
   - **Run functional regression tests** —
     `npx playwright test --project=functional --grep "$GREP_TAGS"`, where `GREP_TAGS`
     comes from the `tags` `workflow_dispatch` input and defaults to `@regression`.
   - **Run API tests** — `npx playwright test --project=api`, with no `--grep` filter, so
     it executes every scenario under `features/api/`.
   - There is **no site matrix** — this workflow runs a single site, driven by
     `BASE_URL`/`TEST_ENV` (default `https://demowebshop.tricentis.com` / `stage`, overridable
     via the `environment` input or the `BASE_URL`/`TEST_ENV` repo variables).
   - A separate `api.yml` workflow also runs the `api` project on pushes/PRs that touch
     `scenarios/api/**`, `features/api/**`, `steps/api/**`,
     `fixtures/test-data/api-services.js`, `fixtures/test-data/environments.js`, or
     `playwright.config.js`. If both are red, fix the cause once — they run the same
     project.
4. **For an API failure**, identify the service from the failing `.feature` file under
   `features/api/` and the failing step (auth vs. contract vs. endpoint reachability).
   > **Scope caveat:** only **two** services are actually wired up in
   > `fixtures/test-data/api-services.js` today — **MuleSoft** (`x-api-key`) and
   > **Algolia** (`x-algolia-api-key`) — and there are just three feature files
   > (`dam-mulesoft-asset-metadata-auth-validation`,
   > `mulesoft-algolia-asset-exclusion-without-pim`,
   > `mulesoft-product-malformed-webhook-validation`). `regression.yml` passes secrets
   > for Okta, Akeneo, CDMS, Data Hub and Regulatory DB as well, but **no scenarios
   > exercise them yet** — those env blocks are provisioned ahead of the tests, not
   > evidence of coverage. Don't go hunting for an Okta test that doesn't exist.
   > For credential expiry specifically, see `api-credential-expiry.md`.
5. **For a UI failure**, follow the same trace-viewer workflow as
   `smoke-failure-triage.md` steps 4–6 (download `regression-report-<run_id>` — no
   per-site suffix — open the trace, categorize selector/environment/data/flake).
6. **PII note:** every artifact you download has already been scrubbed of text-based PII
   by `scripts/scrub-artifacts.js` (trace JSON, network logs, response bodies) — but it
   **cannot** redact PII rendered as pixels in a screenshot or video. Don't assume a
   screenshot is safe to share externally just because it came from CI.

## Expected outputs

- Root cause identified (functional selector/data/environment/flake, or a specific API
  service credential/scope issue).
- For a genuine API failure: the responsible service team contacted with the specific
  failing scenario and step named.

## Escalation contacts

- Framework-level questions: raise in Teams the same day (`docs/governance.md` exists
  but is still a stub — its escalation-path section isn't written yet).
- API credential issues: see `api-credential-expiry.md` for per-service rotation
  contacts.
- AEM/Dispatcher environment issues (QA/Stage down or auth-gated unexpectedly): contact
  whoever holds `AEM_SERVICE_ACCOUNT_USER`/`PASS` access (obtained via SailPoint, IAM
  contact: Mack Bushell — see `.env.example`).
