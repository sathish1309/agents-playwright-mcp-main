# FAQ

Real questions that come up when joining this project, framed as Q&A so both humans and
Copilot can retrieve them directly. Grow this over time as new onboarding questions come
in - don't remove an entry just because it seems obvious in hindsight.

## Why can't I edit `playwright.config.js` as a tester?

Because it's framework configuration, not scenario authoring - the
`@solventum-tester` agent's hard rules ([.github/agents/solventum-tester.agent.md](../.github/agents/solventum-tester.agent.md)) explicitly forbid editing `playwright.config.js`, `fixtures/`, `.github/workflows/`, or `package.json`. If you need a framework change, switch to `@solventum-dev`; the tester agent will tell you this itself if you ask it to make one of these changes.

## Why was my step rejected as ambiguous or a duplicate?

Because `steps/**/*.steps.js` is one global step registry (see [steps/README.md](../steps/README.md)) - a near-duplicate step (e.g. "I enter text into the search box" vs. an existing parameterized "I enter {string} into the {string} field") creates ambiguity about which one Playwright should match. Run `match_scenario_steps` before authoring a new step to see if an existing one already covers it - reuse it instead of writing a paraphrase.

## Why can't I commit visual baseline PNGs from my laptop?

Because a baseline generated on a different OS/font-rendering stack than CI will never match pixel-for-pixel, causing perpetual false failures. Baselines must be generated inside the official Playwright Docker image via `npm run visual:update-baselines` - the Husky pre-commit hook blocks PNG baselines committed any other way.

## What's the difference between `dev`, `qa`, `stage`, and `prod-public`?

See [docs/GLOSSARY.md](GLOSSARY.md)'s "Environments" entry for what each `TEST_ENV` tier resolves to. The practical difference for authoring: `prod-public` needs no extra tag, while `dev`/`qa`/`stage` scenarios (including `stage`, the default) require one of the data-discipline tags below - see the next question.

## Why does my `dev`/`qa`/`stage` scenario need `@uses-synthetic-data` or `@uses-real-data`?

Because pre-production environments can contain non-public data, and [scripts/lint-scenarios.js](../scripts/lint-scenarios.js) enforces that every scenario targeting `dev`/`qa`/`stage` declares which kind of data it uses - synthetic (safe, fabricated) or real (requires extra care). A scenario missing one of these two tags on a non-`prod-public` environment fails `npm run lint:scenarios`.

## Why doesn't this framework automatically fix broken tests?

Because every fix — however small, even a one-line selector update — is deliberately
routed through a human. There is no self-healing, auto-repair, or auto-PR mechanism
anywhere in this framework, by design. What it does provide is fast, structured
diagnosis: `summarise_results_json` for a top-level pass/fail/flaky summary, and
`diagnose_test_failure` for a categorized deep-dive (selector-change / environment-issue
/ data-change / ci-flakiness) on one specific failing scenario, including — for
selector-change diagnoses — candidate step-definition and feature-invocation line
matches. See `docs/TEST-FAILURE-DIAGNOSIS-AND-HEALING.md` for the full scope and
end-to-end user flow from a red CI check to a merged fix.
