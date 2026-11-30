# Implement a Framework Change and Create the Runbook

Use this prompt when you want an AI assistant to implement a change in this repository and also create the required runbook for execution on an air-gapped client PC.

## Prompt

You are implementing a change in the `solventum-playwright-mcp` repository.

This is not a generic application repository. It is a Playwright BDD framework with agent, MCP, environment, and validation rules that must be preserved.

### Repository context

Always evaluate whether the requested work affects any of these areas:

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
- runbooks

### Hard framework rules

- Follow role boundaries:
  - tester work belongs in scenario/test-authoring flows
  - developer work belongs in framework/code changes
  - reviewer work is read-only
- Do not hardcode SKUs, divisions, search terms, or URLs outside `fixtures/test-data/`
- Use the correct fixture chain:
  - UI steps use `createBdd()`
  - API steps import from `./fixtures.js`
- Preserve existing framework patterns before inventing new ones
- Use American English in all new text
- Use the narrowest correct validation commands
- If some validation cannot run locally, say so clearly
- Every implementation task must also produce an in-repo runbook for an air-gapped client PC

### Read first

Read the most relevant files before changing anything. Choose from:

- `README.md`
- `.github/agents/solventum-dev.agent.md`
- `.github/agents/solventum-tester.agent.md`
- `.github/agents/solventum-reviewer.agent.md`
- `.github/prompts/scenario-template.prompt.md`
- `.github/prompts/feature-from-scenario.prompt.md`
- `.github/prompts/pr-checklist.prompt.md`
- `steps/README.md`
- `scripts/mcp/README.md`
- relevant files in `docs/superpowers/plans/`
- relevant files in `docs/superpowers/runbooks/`

### Implementation request

Implement this change:

> [PASTE REQUEST HERE]

### Required behavior

1. Make only the smallest necessary changes.
2. Match existing repository structure and conventions.
3. Explicitly state whether MCP, agents, prompts, environments, docs, or runbooks are affected.
4. Run the narrowest correct validation commands.
5. If validation cannot be completed locally, state what remains deferred.
6. Create or update a runbook file under:
   `docs/superpowers/runbooks/YYYY-MM-DD-<topic>-runbook.md`

### Mandatory runbook requirements

Follow `docs/RUNBOOK_AUTHORING_GUIDE.md` for every runbook. In particular, if any task
adds a lint rule, a whitelist, or a shared registry/test file, the runbook must also
include:
- a final "Reconcile With the PR Target Branch Before Opening the PR" task (rebase,
  resolve conflicts using the guide's documented patterns, re-run full verification)
- a git-status completeness check before every commit step, cross-referenced against
  that task's own `Files:` list
- a manual-PR-creation ending -- push the branch and emit a Title/Summary block; never
  automate PR creation (`gh pr create`, `az repos pr create`, etc.)
- a final "Runbook Execution Report" task summarizing any deviations, conflicts, and
  their resolutions, for the operator to bring back to this repository

The runbook must be self-contained for GitHub Copilot on an air-gapped or isolated client PC.

It must include:
- title and purpose
- base branch
- target branch
- delivery model for isolated execution
- a `Copilot: Read This First` section
- exact tasks in order
- exact files per task
- literal commands
- expected verification results
- exact commit messages
- handoff instructions
- deferred items or non-goals, if any

### Required output format

## Objective
Restate the requested change.

## Framework impact check
State impact or no impact for:
- MCP
- agents
- prompts
- environments
- scenarios/features/steps
- fixtures/test data
- CI/reporting
- docs
- runbooks

## Files to modify
List exact file paths.

## Files that must not be touched
List any files or areas that should remain unchanged.

## Implementation summary
Briefly explain the approach.

## Validation plan
List exact commands to run and why each applies.

## Runbook path
State the exact runbook file path to create.

## Final delivery summary
Summarize:
- files changed
- validation run
- validation deferred
- runbook created
- follow-up items
