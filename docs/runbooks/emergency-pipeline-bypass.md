# Runbook: Emergency Pipeline Bypass

> **Ticket:** MARTECH-1429 — Execution Runbook
> **Status:** Draft, pending peer walk-through validation by a team member who was not
> the primary author (see MARTECH-1429 AC3). **Contains a documented gap — read the
> callout in step 1 before relying on this runbook for a regression incident.**
> **Audience:** Tech Lead (approval authority), QA team (requesters).

## Purpose

Document when and how to bypass a pipeline gate under time pressure, and who must
approve it.

## ⚠️ Known gap — read this first

MARTECH-1429's acceptance criteria describe a `REGRESSION_SOFT_FAIL` toggle analogous to
`VISUAL_SOFT_FAIL`. **`REGRESSION_SOFT_FAIL` does not exist anywhere in this codebase —
there is no repo variable, no workflow reference, no code path for it.** Rather than
describing behavior that isn't real, this runbook documents that gap plainly. Today,
`regression.yml` has **no soft-fail toggle at all** — a `@regression` (or API) test
failure always hard-fails that job; the only escape hatches are the general-purpose
ones in step 3 below. The same is true of `smoke.yml` and `api.yml`.

## Prerequisites

- Tech Lead (Mat or Uday) availability for sign-off — every bypass in this runbook
  requires it.
- Repo admin access (for the `VISUAL_SOFT_FAIL` variable) or `workflow_dispatch`
  permission (for a scoped manual run).

## Step-by-step

1. **Confirm this is actually an emergency**, not routine flakiness — see
   `smoke-failure-triage.md` / `regression-failure-triage.md` first. Bypassing a gate
   should be rarer than fixing the underlying issue.
2. **`VISUAL_SOFT_FAIL` (the one real toggle that exists today):**
   - **What it does:** sets `continue-on-error: ${{ vars.VISUAL_SOFT_FAIL == 'true' }}`
     on `visual.yml`'s screenshot-comparison step — a visual failure no longer fails the
     job, but the diff still shows up in the report.
   - **When to use it:** during an intentional baseline-stabilization window (the repo's
     own comment suggests ~4 weeks) — never as a permanent workaround for flaky visual
     tests (fix the flakiness instead, e.g. via `stabilizePage()`).
   - **How to enable:** **GitHub → Settings → Variables → Actions →
     `VISUAL_SOFT_FAIL=true`**. To disable, unset it or set it to anything other than
     `'true'` (the workflow treats absence as strict/false).
   - **Mandatory sign-off:** Tech Lead (Mat or Uday) — this is a pipeline-gate change,
     not a routine test fix, so it carries a higher bar than a normal code review.
   - **It does not relax the Docker-only baseline rule** — the two are separate,
     unrelated concerns. See the rationale at the top of `scripts/update-baselines.sh`
     and the snapshot-update guard in `.husky/pre-commit`.
3. **For a regression (or smoke) failure, with no soft-fail toggle available, the only
   real options today are:**
   - **Fix forward** — the intended path. Identify root cause (see the triage runbooks)
     and ship a fix.
   - **Re-run the job** — if triage points to a transient environment issue (step 6 of
     `smoke-failure-triage.md`), a clean re-run with no code change is legitimate and
     requires no special approval.
   - **Scope a manual run to a narrower tag set** — `regression.yml`'s
     `workflow_dispatch` accepts a `tags` input (default `@regression`); a Tech Lead
     could dispatch a run against a narrower/different tag to unblock something specific
     without touching the underlying failure. This does not "bypass" the failing test —
     it just avoids re-running it while a fix is in progress. Note the `tags` input
     filters the **functional** step only; the API step always runs unfiltered.
   - **Branch-protection override** — if your GitHub repo settings allow admins to merge
     past a failed required status check, that is a GitHub-level capability outside this
     framework's control, not something this repo enforces or grants by default. Using
     it is a genuine emergency bypass and should be treated with the same care as
     disabling a safety check in production — Tech Lead approval required, and the
     underlying failure must still be fixed immediately after merge, not forgotten.
4. **Document every bypass.** Whichever path you used, record in the PR/incident: what
   was bypassed, why, who approved it, and the follow-up ticket to actually fix the root
   cause. An undocumented bypass is indistinguishable from an accident next time someone
   reads the history.

## Expected outputs

- A clearly documented decision trail (what was bypassed, by whom, why, follow-up
  ticket).
- If `VISUAL_SOFT_FAIL` was toggled: a plan/date to unset it once baselines stabilize.

## Escalation contacts

- All bypass approvals: Tech Lead (Mat or Uday) — no bypass in this runbook should
  happen without their explicit sign-off, documented in the PR or incident record.
- If you believe a `REGRESSION_SOFT_FAIL`-equivalent is genuinely needed (not just
  "convenient"), raise it as a framework-level change proposal (`docs/governance.md`
  exists but its framework change-process section is still a stub, so raise this with
  the framework maintainer directly for now) rather than working around the gap ad hoc.
  Implementing it would mean adding
  `continue-on-error: ${{ vars.REGRESSION_SOFT_FAIL == 'true' }}` to `regression.yml`'s
  test steps, mirroring `visual.yml`.
