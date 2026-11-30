# PR Review Checklist

Use with `@solventum-reviewer`. Prompt: "Review this PR. Run the full invariant checklist and give me the suggested comment."

## What the agent checks

1. `check_securiti_consent` — no new OneTrust references
2. `scan_pii_patterns` — no PII in new test data or fixtures
3. `lint_scenario` — all new scenarios pass v5.1 structure
4. `diff_scenarios_vs_features` — no new orphan scenarios or features
5. `summarise_results_json` — latest CI run summarised
6. Manual: any dev/qa/stage scenario carries `@uses-synthetic-data` or `@uses-real-data`
7. Manual: no hardcoded SKUs/search terms outside `fixtures/test-data/`
8. Manual: `match_scenario_steps` on the PR's scenario file(s) shows no avoidable "new"
	step that duplicates existing `steps/common/*` wording
9. Manual: new `steps/pages/*.steps.js` files delegate to a `.page.js` page object — no
	direct `page.getByRole`/`getByLabel`/`getByText`/`getByTestId`/`locator` calls left
	inline (enforced by lint)

## Output

Invariant table + suggested PR comment + clarifying questions.
