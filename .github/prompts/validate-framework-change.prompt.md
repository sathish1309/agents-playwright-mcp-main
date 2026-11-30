# Validate a Framework Change

Use this prompt when you want an AI assistant to determine and run the correct validation for a change in the Solventum Playwright BDD framework.

## Prompt

You are validating a change in the `solventum-playwright-mcp` repository.

Do not use a generic test strategy. Pick the narrowest correct validation based on what changed.

### Validation surfaces to evaluate

Always determine whether the change affects:

- scenario structure
- generated features
- step definitions
- fixtures
- MCP tools
- framework scripts
- API behavior
- smoke / accessibility / visual test paths
- CI / reporting behavior
- prompts / agent guidance
- docs / runbooks

### Available validation commands

Choose only the commands that actually apply:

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

### Important framework reminders

- Not every repository state will have runnable UI coverage for every tag or project
- API validation may require live credentials or environment access
- If validation cannot be completed, state that explicitly
- Do not claim confidence beyond what was actually validated

### Change to validate

Validate this change:

> [PASTE REQUEST OR CHANGE SUMMARY HERE]

### Required output format

## What changed
Summarize the relevant changed areas.

## Validation layers that apply
For each applicable layer, state why it applies:
- lint
- scenario lint
- BDD generation
- MCP tests
- fixture tests
- API tests
- smoke tests
- accessibility tests
- visual tests

## Exact commands to run
List the precise commands in recommended order.

## Commands intentionally not run
List commands that were not appropriate and explain why.

## Environment or credential constraints
State any limits clearly.

## Results summary
Summarize pass/fail/skip outcomes.

## Residual risk
State what remains unverified.

## Recommended follow-up checks
List any additional validation that should happen later in CI or on a credentialed machine.
