# Runbook: Trigger Manual Regression / Visual Run

> **Ticket:** MARTECH-1429 — Execution Runbook
> **Status:** Draft, pending peer walk-through validation by a team member who was not
> the primary author (see MARTECH-1429 AC3).
> **Audience:** QA team.

## Purpose

Both `regression.yml` and `visual.yml` normally run on a schedule (nightly). This
runbook covers triggering either one on demand via `workflow_dispatch`, without waiting
for the schedule.

## Prerequisites

- Write access to the repository (or a role permitted to trigger workflow runs).

## Step-by-step — GitHub UI

1. Go to the repository's **Actions** tab.
2. In the left sidebar, select **Regression Tests** (or **Visual Regression Tests**).
3. Click **Run workflow** (top-right of the runs list).
4. Choose the branch to run against (usually `develop` or `main`).
5. **Fill in the inputs.**
   - **Regression Tests** has two optional inputs: `tags` (defaults to `@regression`) and
     `environment` (a choice of `stage`/`prod-public`/`qa`/`dev`, defaulting to `stage`).
     Override `tags` to run a narrower or different grep expression — e.g.
     `@regression and @search` to scope to search-related scenarios only.
   - **Visual Regression Tests** has an `environment` input only — there is **no `tags`
     input**. It always runs the same `@visual-smoke` grep across the `visual` and
     `visual-mobile` projects; there is no way to scope a manually-triggered visual run
     to a different tag subset today.
   - Note the `tags` input drives `--grep` for the **functional** step only. The API step
     (`npx playwright test --project=api`) always runs unfiltered, so a narrow `tags`
     value will not stop API scenarios from executing.
6. Click **Run workflow** to start it.
7. **What to expect.** Each workflow has a **single job** — `regression` or `visual`
   respectively (there are no separate functional/API/notify jobs and no site matrix).
   A manually-triggered run still sends the same Teams and email notifications as a
   scheduled one — both are gated on `if: always()`, not on the event type — so it is
   not silent.

## Step-by-step — GitHub CLI (equivalent, faster for repeat use)

```bash
# Regression, default tags
gh workflow run regression.yml --ref develop

# Regression, custom tags
gh workflow run regression.yml --ref develop -f tags="@regression and @search"

# Regression against a different environment
gh workflow run regression.yml --ref develop -f environment=qa

# Visual (environment input only — no tags input)
gh workflow run visual.yml --ref develop
```

## Expected outputs

- A new run appears in the Actions tab for the chosen workflow, on the chosen branch and
  input scope.
- The same GitHub Pages report (`PAGES_URL`) plus Teams and email notifications as a
  scheduled run, once it completes.

## Escalation contacts

- If the workflow doesn't appear to start (no new run in the Actions tab within a
  minute), confirm you have the required permission level, then raise it in Teams
  (`docs/governance.md`'s escalation-path section is still a stub today).
