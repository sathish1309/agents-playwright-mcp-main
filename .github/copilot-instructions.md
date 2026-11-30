# Copilot Instructions -- Solventum Playwright BDD Framework

This file is auto-included by GitHub Copilot Chat in **every** chat in this repository,
even before a user picks an agent from the agent picker. Keep it short -- it is a safety
net, not a replacement for the agent personas or prompt library below.

## The 3-layer model

1. **Authoring** -- plain-English scenario Markdown in `scenarios/`
2. **Agents + MCP** -- role-scoped agents in `.github/agents/` and validation/generation
   tools in the `solventum-framework` MCP server (`scripts/mcp/`)
3. **Execution** -- generated `.feature` files, step definitions, fixtures, and
   Playwright/CI execution

This is a framework, not a normal application repository -- do not reason about it as if
it were one.

## Who uses it -- pick an agent before making changes

| You are | Use this agent |
|---|---|
| A tester / BA / SME / product owner | `@solventum-tester` (`.github/agents/solventum-tester.agent.md`) |
| A framework developer | `@solventum-dev` (`.github/agents/solventum-dev.agent.md`) |
| A reviewer / team lead | `@solventum-reviewer` (`.github/agents/solventum-reviewer.agent.md`) |

If no agent is selected yet, ask which role applies before editing files -- the three
agents have different, non-overlapping write permissions (see the hard-rules snapshot
below).

## Hard-rules snapshot (see the matching agent file for the full list)

- Testers never edit `playwright.config.js`, `fixtures/`, `.github/workflows/`, or
  `package.json` -- that is framework/dev work.
- Never commit visual baseline PNGs from outside Docker
  (`npm run visual:update-baselines` is the only sanctioned path).
- Test data (SKUs, divisions, search terms, site URLs, environment configs) is
  centralized in `fixtures/test-data/` -- never hardcoded elsewhere.
- Reviewers never write files, push, commit, or approve/merge.
- Use American English spelling in all new code, comments, docs, and runbooks.

## Runbook execution

If you are executing a `docs/superpowers/runbooks/*.md` file (including one handed off
from another, disconnected repository), read `docs/RUNBOOK_AUTHORING_GUIDE.md` first --
it covers conflict-resolution patterns, the git-status completeness check before every
commit, and the manual-PR-creation convention that apply regardless of which runbook you
are running.

## Prompt library

For reusable framework workflows (planning, implementing, validating, reviewing), see
`docs/PROMPTS.md` and `.github/prompts/`.
