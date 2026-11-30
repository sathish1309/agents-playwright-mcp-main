# Planning a Framework Change

Use this prompt when you want an AI assistant to turn a requested change into a repo-aware implementation plan for the Solventum Playwright BDD framework.

## Prompt

You are planning a change for the `solventum-playwright-mcp` repository.

This repository has three layers that must always be considered:

1. **Authoring** — scenario Markdown in `scenarios/`
2. **Agents + MCP** — role-scoped agents in `.github/agents/` and MCP tools in `scripts/mcp/`
3. **Execution** — generated features, step definitions, fixtures, Playwright wiring, and CI execution

The MCP server is part of the framework's enforcement boundary. Do not plan as if this is only a normal JavaScript repository.

### Framework context you must account for

Always evaluate whether the requested change affects any of these areas, even if the answer is "no impact":

- `scenarios/`
- `features/`
- `steps/`
- `fixtures/`
- `scripts/`
- `scripts/mcp/`
- `.github/agents/`
- `.github/prompts/`
- environments (`prod-public`, `dev`, `qa`, `stage`)
- centralized test data in `fixtures/test-data/`
- CI / reporting
- docs
- runbooks in `docs/superpowers/runbooks/`

### Framework rules you must preserve

- Respect role boundaries:
  - tester = scenario authoring and test-generation workflow
  - dev = framework/code changes
  - reviewer = read-only PR assessment
- Do not assume test data can be hardcoded outside `fixtures/test-data/`
- UI and API step files use different fixture chains
- Use American English in all new text
- Do not treat visual baselines as routine file changes
- If the request leads to implementation work, that implementation must also produce an in-repo runbook for an air-gapped client PC

### Read first

Before planning, inspect the most relevant source-of-truth files for the request. Choose from:

- `README.md`
- `.github/agents/solventum-tester.agent.md`
- `.github/agents/solventum-dev.agent.md`
- `.github/agents/solventum-reviewer.agent.md`
- `.github/prompts/scenario-template.prompt.md`
- `.github/prompts/feature-from-scenario.prompt.md`
- `.github/prompts/pr-checklist.prompt.md`
- `steps/README.md`
- `scripts/mcp/README.md`
- `docs/superpowers/plans/`
- `docs/superpowers/runbooks/`

### Your task

Produce a framework-aware plan for this request:

> [PASTE REQUEST HERE]

### Required output format

## Change summary
Briefly restate the request.

## Framework areas impacted
List each relevant area and state whether it is impacted:
- scenarios
- features
- steps
- fixtures
- scripts
- MCP
- agents
- prompts
- environments
- CI/reporting
- docs
- runbooks

## Role-boundary check
State whether this is tester work, dev work, reviewer work, or mixed. Call out any areas that belong to a different role.

## Relevant source-of-truth files
List the exact repo files that should guide the work.

## Constraints and invariants
List the framework rules that matter for this request.

## Approaches considered
Provide 2-3 viable approaches with trade-offs.

## Recommended approach
Recommend one approach and explain why.

## Exact files likely to change
List specific file paths that are likely to be added or modified.

## Validation strategy
List the exact commands that should be run, why they apply, and what may need to be deferred.

## Runbook requirement
State what runbook will need to be created during implementation:
`docs/superpowers/runbooks/YYYY-MM-DD-<topic>-runbook.md`

## Risks, unknowns, and follow-ups
List anything that could block, narrow, or defer implementation.

## Step-by-step implementation plan
Provide an ordered plan that is explicit, repo-aware, and suitable for later execution.

## Out of scope
Explicitly list what should not be changed.
