# Test Failure Diagnosis & Healing

> **Status:** Both layers described below are shipped and in use. The
> `diagnose_test_failure` MCP tool merged as part of this same change, alongside its
> locator-definition lookup extension for selector-change diagnoses. 221 MCP tests pass
> at merge time.
>
> **Audience:** QA team, framework maintainers, and anyone whose PR failed a CI check —
> including non-technical stakeholders (BAs/POs) who need to understand what's
> happening without reading code.

## Purpose

This document answers, in one place: what does this framework do when a test fails,
who (or what) decides why, and what happens next — all the way from a red CI run to a
merged fix. It exists so that scope is explicit: **there is no automated self-healing in
this framework, by design.** Every fix, however small, is authored and approved by a
human. What the framework provides is fast, structured, human-readable diagnosis, via
two shipped MCP tools: a run-level summary tool and a scenario-level diagnosis tool.

## Scope at a glance

| Capability | Status |
|---|---|
| Parse a CI run's results into pass/fail/flaky stats | ✅ `summarise_results_json` MCP tool |
| Show the first 10 failures with a one-line error each | ✅ `summarise_results_json` |
| Show the **full** error text, extracted locator detail, and a suggested root-cause category for **one specific** failing scenario | ✅ `diagnose_test_failure` MCP tool |
| Categorize a failure as selector-change / environment-issue / data-change / ci-flakiness | ✅ `diagnose_test_failure` suggests the category automatically (still a suggestion, not a verdict); a manual decision tree (see your own equivalent of `docs/runbooks/smoke-failure-triage.md`) remains the fallback |
| Locate the exact line of code to edit | 🟡 partially automated — for selector-change diagnoses, `diagnose_test_failure` locates *candidate* step-definition lines (matching the failing locator's role) and *candidate* feature-invocation lines (matching its accessible name); it does not identify *the* single line to edit with certainty, and never edits anything |
| Apply a fix to a locator, step, or fixture | ❌ never automated |
| Open a pull request | ❌ never automated (manual-PR-creation convention) |
| Post a comment on the PR / run in CI automatically | ❌ not implemented |

**Explicitly out of scope, permanently (not a future roadmap item unless separately
proposed and approved):**
- Any tool or workflow step that edits a locator, step definition, fixture, or any other
  file automatically.
- Any CI step that runs diagnosis automatically and posts a PR comment (would require a
  new `pull-requests: write` permission — a separate, more sensitive governance
  decision).
- Any auto-retry, auto-quarantine, or flaky-test auto-skip mechanism beyond Playwright's
  own built-in retry configuration.
- Any suggested or invented replacement locator string — the locator-lookup extension
  locates where the existing, failing locator is defined/invoked; it never proposes a
  new one.

## How it works today

1. **A test fails in CI.** Your CI workflow runs, and the `json` reporter writes
   `playwright-report/results.json`.
2. **A human is prompted to look.** CI notifications fire with pass/fail/flaky counts,
   but **no AI-generated diagnosis** — a human decides to dig in.
3. **The human (or an agent on their behalf) asks for a summary.** The agent calls the
   `summarise_results_json` MCP tool and gets back stats + the first 10 failures, each
   with a one-line (200-char) error snippet.
4. **A human asks for detail on one specific failure.** The agent calls
   `diagnose_test_failure` and returns the full error text, extracted locator detail, a
   suggested root-cause category, a pointer to your team's root-cause-triage runbook (if
   one exists), and — for `selector-change` diagnoses — candidate step-definition and
   feature-invocation line matches.
5. **The fix is scoped and authored by a human.** No tool in this framework applies a
   fix, invents a replacement locator, or opens a PR automatically.
6. **The PR is opened manually**, per your team's own PR-creation convention.
7. **Normal review gates apply** — linked ticket, passing smoke, no lint warnings, peer
   review.

## What `diagnose_test_failure` adds

- **Input:** an optional `scenario` title filter, an optional `file` filter, and the
  path to `results.json` (same default as `summarise_results_json`).
- **Output, per matching failure:** the full error message and stack (not truncated),
  the extracted `Locator:`/`Expected:`/`Received:` values when Playwright's own error
  text contains them, a suggested root-cause category (`selector-change` /
  `environment-issue` / `data-change` / `ci-flakiness` / `unknown`), a pointer to your
  team's root-cause-triage runbook, and — for `selector-change` diagnoses only —
  candidate `stepDefinitions` and `featureInvocations` line matches.
- **What it will never do:** write to any file, suggest or invent a specific replacement
  locator string, or claim certainty about which single line to edit. It answers "what
  failed, why might it have failed, and (for selector changes) which files are the
  likely starting point" — not "here's the fix."

## Governance and escalation

- Any change to this tooling (the MCP server, the prompts, the runbooks) should be
  treated as framework-level per your team's own governance process and reviewed
  accordingly.
- If a diagnosis is ambiguous, or the suggested category doesn't match what a trace
  shows, treat it as a signal to escalate rather than force it into one of the four
  categories.

## References

- `scripts/mcp/README.md` — the MCP tool inventory and read-only/suggest-only contract
  every tool (including this one) must follow.
