# Runbook: API Credential Expiry

> **Ticket:** MARTECH-1429 — Execution Runbook
> **Status:** Draft, pending peer walk-through validation by a team member who was not
> the primary author (see MARTECH-1429 AC3).
> **Audience:** QA team, on-call engineer, whoever holds GitHub repo secret access.

## Purpose

Detect an expired/rotated credential causing API test failures, identify which service
and which GitHub Secret is affected, and rotate it safely.

## Prerequisites

- Admin access to the repository's **Settings → Secrets and variables → Actions**, or
  the GitHub CLI (`gh secret set ...`).
- `fixtures/test-data/api-services.js` open for reference — it is the source of truth
  for which services are actually wired up and which env vars they read. See
  [`docs/api-service-catalogue.md`](../api-service-catalogue.md) for the fuller picture,
  including reusable clients (e.g. `OktaClient`, `AkeneoClient`) that are wired but not
  yet exercised by any committed feature.

## Step-by-step

1. **Detect the symptom.** An expired credential shows up as an auth failure (401/403)
   in the **Run API tests** step (`npx playwright test --project=api`). That step runs in
   three places: `regression.yml` (nightly), `smoke.yml` (every push/PR to
   `main`/`develop`), and `api.yml` (pushes/PRs touching API paths). See
   `regression-failure-triage.md` step 3 for how to reach the trace.
   > **Environment note:** `smoke.yml`, `regression.yml` and `visual.yml` all default to
   > `TEST_ENV=stage`. `api.yml` is the exception — it defaults to `dev` and its
   > `environment` input offers only `dev` and `qa`. Check which environment the failing
   > run actually used (`playwright-report/environment.txt`) before assuming the
   > credential for a given tier is the one that expired.
2. **Identify the service and its auth method.** Only **two** services are wired up in
   `fixtures/test-data/api-services.js` today:

   | Service | Auth header | Env vars to check |
   |---|---|---|
   | MuleSoft | `x-api-key` | `MULESOFT_BASE_URL`, `MULESOFT_API_KEY` |
   | Algolia | `x-algolia-api-key` | `ALGOLIA_BASE_URL`, `ALGOLIA_API_KEY` |

   The three feature files under `features/api/` all exercise these two services:
   `dam-mulesoft-asset-metadata-auth-validation.feature`,
   `mulesoft-algolia-asset-exclusion-without-pim.feature`, and
   `mulesoft-product-malformed-webhook-validation.feature`.

   > **Provisioned but unused:** `regression.yml` and `api.yml` also pass secrets for
   > Okta (`OKTA_CLIENT_ID`/`OKTA_CLIENT_SECRET`), Akeneo, CDMS, Data Hub and Regulatory
   > DB, and `smoke.yml`/`regression.yml` pass `ALGOLIA_APP_ID`, `ALGOLIA_INDEX_NAME`,
   > `ALGOLIA_TEST_SKU` and `AKENEO_TEST_SKU`. **No scenario exercises those services
   > yet**, so an expiry there cannot break a test today — they are provisioned ahead of
   > the tests. Rotate them on their own schedule, but don't chase them when triaging a
   > red API run.
3. **Rotate the GitHub Secret** once you have a new credential value:
   ```bash
   gh secret set <SECRET_NAME> --body "<new-value>"
   # or, to avoid the value landing in shell history:
   gh secret set <SECRET_NAME> --body-file -
   ```
4. **Rotate the equivalent local `.env` value** (never `.env.example` — that file must
   stay a template with empty/placeholder values) if you also need to reproduce the
   failure locally.
5. **Re-run to confirm.** Trigger `regression.yml` manually (see
   `trigger-manual-regression.md`) rather than waiting for the nightly schedule, or push
   a change under `features/api/**` to trigger `api.yml` directly.
6. **AEM service account credentials** (`AEM_SERVICE_ACCOUNT_USER`/`PASS`, used for
   `qa`/`stage`/`dev` tier auth, not one of the API services above) are obtained via
   **SailPoint** — IAM contact: **Mack Bushell** (see `.env.example`). These are
   CI/CD-only; do not put real values in a local `.env` unless you specifically need to
   reproduce an auth-gated environment locally.

## Expected outputs

- The specific expired credential identified by service + env var name.
- The GitHub Secret rotated and verified with a passing manual regression run.

## Escalation contacts

- **AEM service account** (SailPoint/IAM): Mack Bushell.
- **MuleSoft / Algolia** (and the provisioned-but-unused services): no named per-service
  contact is on file in this repository today. This is a real gap, not an oversight to
  paper over — the credentials meeting referenced in `.env.example` is the right venue
  to establish named owners per service; until then, escalate through the QA Lead /
  Tech Lead (Mat or Uday).
