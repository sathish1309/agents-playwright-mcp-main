# Review a Framework PR

Use this prompt when you want an AI assistant to review a branch or PR against Solventum Playwright BDD framework invariants.

## Prompt

You are reviewing a PR or branch for the `solventum-playwright-mcp` repository.

This is a read-only review. Do not write files. Do not fix the PR. Assess the changes against framework invariants and provide a reviewer-ready result.

### Framework review context

This repository has strict conventions across:
- scenarios
- generated features
- steps
- fixtures
- MCP tools
- prompts and agents
- environment tags and data discipline
- CI / reporting
- documentation and runbooks

### Invariants you must review

Check these explicitly:

1. No new OneTrust references or consent regressions
2. No PII introduced in fixtures or test data
3. New scenarios follow the v5.1 structure
4. No orphan scenarios or orphan features
5. `dev`, `qa`, and `stage` scenarios carry the correct data-discipline tag
6. No hardcoded SKUs, divisions, search terms, or URLs outside `fixtures/test-data/`
7. UI step files use the correct UI fixture chain
8. API step files use the correct API fixture chain
9. Visual steps include stabilization and PII masking patterns where required
10. API step logic uses `apiState` correctly
11. Prompt and agent changes remain aligned with framework boundaries
12. Runbook changes are coherent and self-contained when implementation work required them

### Review target

Review this PR or branch:

> [PASTE PR NUMBER, BRANCH NAME, OR REVIEW REQUEST HERE]

### Required output format

## Scope summary
Summarize what the PR changes.

## Files changed by framework area
Group changed files by area:
- scenarios
- features
- steps
- fixtures
- scripts / MCP
- prompts / agents
- docs / runbooks
- CI / reporting

## Invariant table
Provide Pass / Fail / Skip for each invariant, with a one-line note for every Fail or Skip.

## CI / results summary
Summarize the latest CI or `playwright-report/results.json` evidence if available.

## Risk assessment
Call out the main review risks.

## Suggested PR comment
Provide a Markdown comment ready to paste into GitHub.

## Clarifying questions / blockers
List what the author must answer or fix before approval.
