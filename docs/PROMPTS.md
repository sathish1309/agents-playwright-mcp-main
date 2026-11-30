# Prompt Library

This repository includes reusable prompts for the Solventum Playwright BDD framework. These prompts are designed to keep framework structure, MCP behavior, agent boundaries, environment rules, validation expectations, and runbook handoff requirements in scope.

They are written to work best with **GitHub Copilot**, but they are also usable with Claude and Sophie with only minor wording changes.

## Why these prompts exist

This repository is not just a test suite. It is a framework with three connected layers:

1. **Authoring** — plain-English scenario Markdown in `scenarios/`
2. **Agents + MCP** — role-scoped agents in `.github/agents/` and validation/generation tools in `scripts/mcp/`
3. **Execution** — generated features, step definitions, fixtures, and Playwright/CI execution

Generic prompts often miss framework-critical areas such as:
- MCP implications
- agent role boundaries
- prompt-library updates
- environment and data-discipline rules
- runbook generation for isolated client-PC execution

These prompts are intended to prevent those omissions.

## Prompt catalog

### 1. Planning a framework change
**File:** `.github/prompts/planning-framework-change.prompt.md`

Use this when you want a framework-aware plan before implementation begins.

This prompt is intended to force consideration of:
- affected framework layers
- MCP impact
- agent and prompt impact
- environment and test-data rules
- validation strategy
- required runbook output

Use it for:
- new framework features
- framework bug fixes
- MCP tool additions or changes
- prompt-library updates
- cross-cutting changes that may affect testing, docs, or review

### 2. Implementing a framework change with a runbook
**File:** `.github/prompts/implement-framework-change-with-runbook.prompt.md`

Use this when the work should produce both:
- the actual repository changes, and
- a self-contained runbook under `docs/superpowers/runbooks/`

This prompt is intended to keep implementation work surgical and repo-aware while also producing the handoff artifact needed for GitHub Copilot on an air-gapped client PC.

Use it for:
- framework code changes
- MCP implementation changes
- prompt-library changes
- documentation changes tied to framework behavior
- any work that must be handed off through a runbook

### 3. Validating a framework change
**File:** `.github/prompts/validate-framework-change.prompt.md`

Use this when you want the AI to select the correct validation path for the changed surface instead of defaulting to a generic test run.

This prompt helps the assistant choose among:
- `npm run lint`
- `npm run lint:scenarios`
- `npm run bddgen`
- `npm run test:mcp`
- `npm run test:fixtures`
- `npm run test:api`
- `npm run test:smoke`
- `npm run test:wip`
- `npm run test:a11y`
- `npm run test:visual`

Use it for:
- post-implementation verification
- triage after a change
- deciding what should run locally vs later in CI
- identifying what validation is blocked by credentials or environment

### 4. Reviewing a framework PR
**File:** `.github/prompts/review-framework-pr.prompt.md`

Use this for read-only review of a branch or PR against framework invariants.

This prompt is intended to align with the reviewer workflow and make sure the review covers:
- scenario/feature consistency
- fixture-chain correctness
- PII and consent checks
- environment tag discipline
- MCP and prompt alignment
- runbook quality where applicable

Use it for:
- PR review
- pre-merge review
- lead/reviewer checklists
- approval-blocker analysis

## Runbook authoring guide

**File:** `docs/RUNBOOK_AUTHORING_GUIDE.md`

Read this before creating or executing any `docs/superpowers/runbooks/*.md` file,
especially a "client repository" runbook handed to GitHub Copilot in a separate,
disconnected copy of this framework. It covers conflict-resolution patterns (reserved
sentinel values, append-vs-replace, narrow Find/Replace anchors), the mandatory
reconciliation task for runbooks that add lint rules or whitelists, the git-status
completeness check before every commit, the manual-PR-creation convention, and
cost/token discipline for model selection. It is a living document -- feed lessons from
real executions back into it.

## How these prompts relate to the agents

### `@solventum-tester`
Use for scenario authoring and plain-English test workflows.

Primary references:
- `.github/agents/solventum-tester.agent.md`
- `.github/prompts/scenario-template.prompt.md`
- `.github/prompts/feature-from-scenario.prompt.md`

### `@solventum-dev`
Use for framework/code changes.

Primary references:
- `.github/agents/solventum-dev.agent.md`
- `steps/README.md`
- `scripts/mcp/README.md`

### `@solventum-reviewer`
Use for read-only PR assessment.

Primary references:
- `.github/agents/solventum-reviewer.agent.md`
- `.github/prompts/pr-checklist.prompt.md`

## Recommended usage flow

### Planning flow
1. Start with `planning-framework-change.prompt.md`
2. Confirm affected framework areas
3. Decide exact files and validation scope
4. Confirm that implementation must also produce a runbook

### Implementation flow
1. Use `implement-framework-change-with-runbook.prompt.md`
2. Make the smallest required changes
3. Create the runbook under `docs/superpowers/runbooks/`
4. Validate the work

### Validation flow
1. Use `validate-framework-change.prompt.md`
2. Run the narrowest correct checks
3. Record what was validated and what remains deferred

### Review flow
1. Use `review-framework-pr.prompt.md`
2. Produce the invariant table
3. Produce the suggested PR comment
4. Capture blockers and clarifying questions

## Runbook expectation

For this repository, implementation-oriented work should assume that a runbook is part of the deliverable, not an optional extra.

The runbook should be created in:

`docs/superpowers/runbooks/YYYY-MM-DD-<topic>-runbook.md`

It should be self-contained enough for GitHub Copilot to execute on an air-gapped or isolated client PC without relying on hidden planning context.

## Reference docs

- `docs/GLOSSARY.md` - terms a newcomer won't know from code alone (BDD/Gherkin, MCP,
  fixtures, tags, environments, divisions/SKUs, Securiti.ai vs. OneTrust).
- `docs/FAQ.md` - real hard-rule refusals and common questions, framed as Q&A.
- `docs/TEST-FAILURE-DIAGNOSIS-AND-HEALING.md` — what test-failure triage/diagnosis
  covers today and the end-to-end user flow from a red CI run to a merged fix.

## Good task phrasing examples

- "Plan a framework-aware change to add a new MCP tool for scenario duplicate detection."
- "Implement this step-definition fix and create the required client-PC runbook."
- "Validate this MCP-server change and tell me which commands should run locally vs later in CI."
- "Review this PR against framework invariants and give me the suggested GitHub comment."

## Notes

- Prefer exact file paths, exact commands, and explicit scope boundaries.
- Prefer surgical changes over broad refactors.
- If a framework area is not affected, say so explicitly rather than ignoring it.
- If validation cannot be completed, say what is blocked and why.
