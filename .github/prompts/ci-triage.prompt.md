# CI Failure Triage

Use with `@solventum-reviewer` or `@solventum-dev` after a failed regression run.

## Prompt

"The regression run failed. Summarise what went wrong and suggest next steps."

## What the agent does

1. Calls `summarise_results_json` to parse `playwright-report/results.json`.
2. Returns stats: total / passed / failed / flaky / duration.
3. Groups failures by feature file.
4. Identifies flaky tests (passed on retry).
5. Suggests root cause category: selector change, environment issue, data change, or CI flakiness.

## Follow-up prompts

- "Show me the full error for <scenario name>" — the agent calls `diagnose_test_failure`
  with a `scenario` filter and returns the full error text, extracted locator detail, a
  suggested root-cause category, candidate step-definition/feature-invocation matches
  (for selector-change diagnoses), and the matching root-cause-triage runbook section.
- "Which tests are flaky?" — agent filters for tests with `results.length > 1`.
- "Is this a consent banner issue?" — agent checks whether failures occur on navigation steps.
