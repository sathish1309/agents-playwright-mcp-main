# Runbook: New Scenario Authoring

> **Ticket:** MARTECH-1429 — Execution Runbook
> **Status:** Draft, pending peer walk-through validation by a team member who was not
> the primary author (see MARTECH-1429 AC3).
> **Audience:** Testers, BAs, SMEs — anyone authoring a new test scenario, technical or
> not.

## Purpose

End-to-end workflow from a plain-language test idea to a merged PR, using the MCP
server as the enforcement boundary at every step.

## Prerequisites

- The `solventum-framework` MCP server registered (`.vscode/mcp.json` for VS Code
  Copilot; `CLAUDE.md`'s `mcpServers` block for Claude Code/Sophie — different config
  schemas, don't cross-copy them).
- Read `.github/prompts/scenario-template.prompt.md` at least once before your first
  scenario. Note a live version skew: that prompt is headed **v5.2**, while the
  `suggest_scenario_template` MCP tool emits a **v5.1** skeleton and
  `scripts/lint-scenarios.js` validates against **v5.1**. The linter is the gate that
  actually blocks a commit, so when the two disagree, satisfy the linter.

## Step-by-step

1. **Write the scenario in plain language first.** Describe what you want to test as
   you'd explain it to a colleague — don't start with Gherkin syntax. Example: "When a
   user searches for 'wound care' on the Solventum site, they should see relevant
   results."
2. **Run the MCP `suggest_scenario_template` tool** to get a filled-in Markdown
   skeleton:
   - Required: `topic` (e.g. `"wound care search"`).
   - Optional: `tags`, `env` (**defaults to `stage`**; validated live against
     `fixtures/test-data/environments.js` — never hardcoded, so it never drifts when an
     environment is added), `site`.
   - Pass `featureTitle` **only** when starting a brand-new scenario file (it prepends
     the required `# <Feature Title>` heading) — omit it when appending another
     `## Scenario:` block to an existing file.
   - When the chosen `env` is an auth-requiring tier, the tool adds the auth tag
     automatically and prompts you to pick `@uses-synthetic-data` or `@uses-real-data`.
3. **Save the output** under `scenarios/<area>/<name>.md`, following the file's required
   structure: `# <Feature Title>` heading, then one or more `## Scenario:` blocks with
   `**Tags:**`, `**Environment:**`, `**Preconditions:**`, `**Actions:**`, `**Expected
   Results:**` (and optional `**Site:**`, `**Test Data:**`, `**Out of Scope:**`).
4. **Check for step reuse before writing anything new.** Run the MCP `match_scenario_steps`
   tool against your draft's Actions/Expected Results lines — it classifies each against
   the live step catalog as **reused**, **near-match**, or **new**. Reuse anything
   flagged reused/near — see `steps/README.md` for the page-object/step routing rules.
5. **Lint the scenario file:**
   ```bash
   npm run lint:scenarios
   ```
   This is the same check the `smoke` job runs in `smoke.yml` (and that `.husky/pre-commit`
   runs locally) — catching a violation here is faster than waiting for CI. The
   pre-commit hook additionally runs ESLint, `scripts/check-scenario-reuse.js` (which
   blocks duplicate scenarios) and `npx bddgen test`.
6. **Generate the `.feature` file + step stubs** via the MCP `generate_feature_skeleton`
   tool, passing the scenario file's path. It maps your Preconditions/Actions/Expected
   Results bullets to Gherkin `Given`/`When`/`Then`/`And` automatically — the first line
   in each group keeps its keyword, every subsequent line in that group becomes `And`.
   You don't write `And` yourself in the Markdown.
7. **Write any new step definitions** the skeleton stubbed out, following the fixture
   chain conventions and step-definition style rules in `steps/README.md` (UI steps use
   `createBdd()` from `playwright-bdd`; API steps import from `steps/api/fixtures.js`).
   A fuller `docs/coding-standards.md` arrives with MARTECH-1431 and is not present on
   this branch yet.
8. **Run smoke locally** before opening a PR:
   ```bash
   npm run test:smoke
   ```
9. **Submit the PR** with: linked Jira/ADO ticket, passing smoke, no lint warnings
   (`npm run lint && npm run lint:scenarios`), and peer review from at least one Experis
   team member (`docs/governance.md`'s PR-requirements section is still a stub, so this
   is a team convention rather than a documented policy today — see
   `.github/prompts/pr-checklist.prompt.md`).

## Expected outputs

- A scenario Markdown file under `scenarios/`, a generated `.feature` file, any new step
  definitions, and a passing local smoke run — all in one PR.

## Escalation contacts

- Tag taxonomy / naming questions: `steps/README.md` and the scenario linter's error
  output (`scripts/lint-scenarios.js`).
- MCP tool behavior questions: `scripts/mcp/README.md` (14 tools under
  `scripts/mcp/tools/` on this branch) or the `@solventum-tester` agent
  (`.github/agents/solventum-tester.agent.md`).
