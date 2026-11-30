# Generating a Feature File from a Scenario

Use with `@solventum-tester` after writing and linting your scenario file.

## Steps

1. **Confirm the scenario is valid:** "Is my scenarios/<area>/<name>.md valid?" — agent calls `lint_scenario`.
2. **Check reuse:** "Check my scenario for reuse" — agent calls `match_scenario_steps` and rewrites any reused/near line in the canonical wording it reports, before generating anything.
3. **Browse the live page:** "Visit <URL> and confirm <element> exists." — agent uses Playwright MCP.
4. **Generate the skeleton:** "Generate the feature file for scenarios/<area>/<name>.md" — agent calls `generate_feature_skeleton`.
5. **Write the files:** "Write those files" — agent writes to `features/` and `steps/`, and (for a new app-specific UI step under `scenarios/ui/`) the companion `steps/pages/*.page.js` file `generate_feature_skeleton` returned alongside it. Before implementing stubs, read `steps/README.md` for fixture chain rules (which imports to use) and step placement guidance (`common/` vs `pages/` vs `api/`).
6. **Run smoke tests:** "Run the smoke tests" — agent runs `npm run test:smoke`.

## Notes

- Generated step stubs have `// TODO: implement` comments. A developer fills these in.
- Do not commit stubs without implementation — they will fail CI.
- Tag the scenario `@skip` if implementation is not ready.
