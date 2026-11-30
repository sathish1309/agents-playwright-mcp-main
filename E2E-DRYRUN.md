# E2E Dry Run Guide (Agent Demo and New-User Onboarding)

This guide is a practical walkthrough for running a complete end-to-end dry run in this framework using three Copilot agents:

- solventum-tester: create tests from plain-English scenarios
- solventum-dev: update framework code safely
- solventum-reviewer: perform invariant-based PR review

Use this for a live demo, onboarding, or self-paced practice.

## Goal

By the end of this dry run, you will be able to:

1. Create a valid scenario and generate feature/step skeletons with agent assistance.
2. Implement the generated step code so the scenario is runnable end to end.
3. Make a safe framework change while respecting v5.1 invariants.
4. Run a structured PR review and produce a reviewer-ready comment.

## Prerequisites

1. Open this repository in VS Code.
2. Use Node 24 LTS.
3. Install dependencies.
4. Confirm MCP server and Copilot agents are available.

```bash
nvm use
npm install
npm run lint
npm run lint:scenarios
```

If MCP tools are not available in chat, run:

```bash
npm run mcp:dev
```

## Workspace Installation and Configuration Verification (Run Before Any Scenario)

Use this as a hard gate before Track A/B/C.

### 1) Verify runtime and dependencies

```bash
node -v
npm -v
npx playwright --version
```

Expected:

- Node resolves to 24.x.
- Playwright CLI is available.

If browsers are not installed locally yet:

```bash
npx playwright install
```

### 2) Verify VS Code workspace wiring

1. Open this repository as the active workspace folder.
2. Install/accept recommended extensions from .vscode/extensions.json.
3. Confirm MCP registration exists in .vscode/mcp.json.
4. Confirm agent files exist under .github/agents/.

### 3) Verify MCP server availability

In Copilot chat, ask a lightweight tool-backed question such as:

```text
List valid test environments from framework test data.
```

Expected:

- Agent returns environment values from MCP-backed test data.

If unavailable, start MCP manually:

```bash
npm run mcp:dev
```

### 4) Verify baseline project health

```bash
npm run lint
npm run lint:scenarios
npm run test:mcp
```

Expected:

- Lint passes.
- Scenario lint passes.
- MCP tests pass.

Only proceed to scenario authoring after these checks are green.

## What You Will Demo

- Track A: Test authoring with solventum-tester
- Track B: Framework update with solventum-dev
- Track C: PR review with solventum-reviewer

Recommended duration: 30 to 45 minutes.

## Track A: Create Tests with solventum-tester

Switch Copilot to the solventum-tester agent.

### Step A1: Ask for a scenario template

Prompt:

```text
Create a v5.1 scenario template for a smoke test that validates top navigation to Medical from the Solventum homepage in prod-public.
```

Expected result:

- A scenario draft with required sections:
  - Tags
  - Environment
  - Preconditions
  - Actions
  - Expected Results

### Step A2: Save scenario under scenarios/

Use a path like:

- scenarios/global/navigation-medical-smoke.md

Prompt:

```text
Write this scenario to scenarios/global/navigation-medical-smoke.md.
```

### Step A3: Lint scenario

Prompt:

```text
Validate scenarios/global/navigation-medical-smoke.md with the scenario linter and explain any issues in plain English.
```

Expected result:

- Agent runs scenario lint.
- Any missing section or format issue is explained clearly.

### Step A4: Confirm UI facts on live page

Prompt:

```text
Visit https://www.solventum.com and confirm that a Medical navigation link is present. Report what text and URL evidence you found.
```

Expected result:

- Agent uses Playwright browsing tools.
- You get evidence-backed validation before generating files.

### Step A5: Generate feature + step stubs

Prompt:

```text
Generate the feature skeleton for scenarios/global/navigation-medical-smoke.md and then write the generated files.
```

Expected result:

- New or updated files under:
  - features/
  - steps/

Note:

- Generated step stubs can include TODO placeholders and may require implementation before CI passes.

### Step A6: Implement step code (required)

Important:

- Stub generation is not completion. The dry run is only complete when step definitions for the new scenario are implemented.
- If generated steps include TODO placeholders or unsupported wording, switch to `solventum-dev` to implement or refactor the step code.
- Reuse existing parameterized steps in `steps/common/` whenever possible. Avoid duplicate wording that creates ambiguous/duplicate step definitions.

Prompt:

```text
Implement the generated step definitions for scenarios/global/navigation-medical-smoke.md so the scenario is executable. Reuse existing common parameterized steps where possible, remove TODO placeholders, and explain what you implemented.
```

Expected result:

- Step files are updated under `steps/` with runnable code.
- No TODO placeholders remain for this scenario path.
- `bddgen`/test execution no longer fails due to missing step implementations.

Recommended verification commands:

```bash
npm run bddgen
rg "TODO|Implement me|pending" steps/
```

Expected verification outcome:

- `npm run bddgen` completes.
- Search returns no placeholder matches related to the new scenario steps.

### Step A7: Run smoke tests

Prompt:

```text
Run the smoke suite and summarize pass/fail in non-technical language.
```

Expected command:

```bash
npm run test:smoke
```

If you get `Error: No tests found`:

- Confirm your new UI scenario was converted into a `.feature` file under `features/` (not only saved in `scenarios/`).
- Re-run feature generation for the scenario, then run `npm run bddgen` and `npm run test:smoke` again.
- In branches with only `features/api/*` present, smoke functional discovery can be empty until at least one non-API `@smoke` feature exists.

## Track B: Update the Framework with solventum-dev

Switch Copilot to the solventum-dev agent.

Use a small, safe change for demo purposes, such as updating internal docs wording, implementing generated step code, or adding a minor MCP test.

### Step B1: Request a bounded framework change

Prompt example:

```text
Make a small framework-safe improvement: implement any generated step stubs needed for the dry-run scenario (or add a focused unit test in scripts/mcp/tests) and run the relevant test command.
```

Expected behavior:

- Agent modifies framework code and/or tests.
- Agent does not edit scenarios/ (tester domain).

### Step B2: Run required validations

Prompt:

```text
Run required validation commands for framework changes and summarize results.
```

Expected commands:

```bash
npm run lint
npm run lint:scenarios
npm run test:mcp
```

### Step B3: Invariant checks (when applicable)

If your change touched consent, CSS, fixtures, test data, or staged PNGs, ask for explicit checks:

```text
Run the relevant invariant checks for this change (Securiti consent, PII scanning, and baseline origin if PNGs changed) and report outcomes.
```

Expected checks:

- check_securiti_consent
- scan_pii_patterns
- check_baseline_origin (only if PNGs are staged)

Important:

- Never bypass baseline guard.
- For baselines, use only:

```bash
npm run visual:update-baselines
```

## Track C: PR Review with solventum-reviewer

Switch Copilot to the solventum-reviewer agent.

This agent is read-only for review workflows. It should not edit files.

### Step C1: Request full invariant review

Prompt:

```text
Review this PR/worktree using the full invariant checklist. Return an invariant table, a suggested PR comment, and clarifying questions.
```

Expected checks:

1. No new OneTrust references.
2. No PII in new test data/fixtures.
3. New scenarios pass v5.1 template.
4. No orphan scenarios/features.
5. Latest test results summary from playwright-report/results.json.
6. qa/stage scenarios include data-discipline tags.
7. No hardcoded SKUs/divisions/search terms outside fixtures/test-data/.

### Step C2: Pasteable output

Expected output format:

1. Invariant table: Pass/Fail/Skip with one-line notes.
2. Suggested PR comment: ready to paste into GitHub.
3. Clarifying questions for the author.

## Suggested Demo Script (Facilitator)

Use this sequence for a smooth live session:

1. Introduce the three-agent model and boundaries.
2. Run Track A end to end (authoring, skeleton generation, step implementation, smoke run).
3. Run Track B with a minimal safe framework change.
4. Run Track C to show objective PR review output.
5. Close with guardrails and common pitfalls.

## Guardrails to Call Out in Demo

1. Tester agent should not change framework core files.
2. Dev agent should not edit scenarios/.
3. Reviewer agent should not modify files, push, approve, or merge.
4. Never commit visual baselines generated outside Docker.
5. Keep test data centralized in fixtures/test-data/.

## Common Pitfalls and Recovery

1. Scenario lint fails:
   - Fix missing required sections or malformed headings.
2. Skeleton generated but steps not implemented:
   - This is now a required completion item: implement the step code before marking the dry run complete.
   - Prefer reuse of existing `steps/common/` parameterized steps; only add new steps when reuse cannot satisfy the scenario.
3. MCP tools unavailable:
   - Verify VS Code MCP registration, then run npm run mcp:dev.
4. Visual baseline confusion:
   - Use Docker baseline update workflow only.

## Exit Criteria (Dry Run Complete)

You can mark this dry run complete when all are true:

1. A new scenario exists under scenarios/ and passes lint.
2. Matching feature/stub files were generated.
3. Generated step stubs for that scenario were implemented (no TODO placeholders remain for the scenario path).
4. At least one relevant test command ran successfully (or failures were clearly explained).
5. A small framework-safe change was validated with lint/test commands.
6. A reviewer-style invariant report and suggested PR comment were produced.

## Fast Start Prompts (Copy/Paste)

### Tester

```text
Create a v5.1 smoke scenario for navigation to Medical on prod-public, save it under scenarios/global/navigation-medical-smoke.md, lint it, validate the target link on the live page, generate feature/step skeletons, write them, implement the generated step code so no TODO placeholders remain for this scenario, and run smoke tests. Explain each result in plain English.
```

### Dev

```text
Make one small, safe framework improvement in code or tests, run lint, scenario lint, and relevant tests, then summarize what changed and which invariants were checked.
```

### Reviewer

```text
Run the full PR invariant checklist on current changes and output: (1) invariant table, (2) suggested PR comment, (3) clarifying questions.
```
