# Solventum Copilot Agents

Three GitHub Copilot chat agents for the Solventum Playwright BDD framework.

## Activating an agent

In VS Code Copilot Chat, click the agent picker (top of chat panel) and select:

- **solventum-tester** — Write and run tests (BAs / SMEs / Product Owners)
- **solventum-dev** — Modify the framework (developers)
- **solventum-reviewer** — Review a PR (team leads, reviewers)

## Recommended model

Use **Claude Sonnet 5** for all three agents. Do NOT use Auto — it routes to expensive premium models and inflates credit consumption. Switch in the Copilot Chat model picker before starting any session.

## File naming convention

These files use the `.agent.md` format standardised by GitHub in 2026. If your Copilot extension version uses the older `.chatmode.md` format, rename the files — the content is identical.

## MCP tools

Each agent can call tools from the `solventum-framework` MCP server (registered in `.vscode/mcp.json`). The server starts automatically when the workspace opens. If it fails to start, run `npm run mcp:dev` to debug. Full tool reference: `scripts/mcp/README.md`.

## DOM snapshot cache (solventum-tester)

The tester agent uses a local `.dom-snapshots/` cache to avoid re-fetching live page DOM on every scenario. Snapshots are valid for 7 days.

- **Weekly refresh (every Monday):** ask `@solventum-tester` → `refresh all snapshots`
- **On-demand refresh:** ask `@solventum-tester` → `refresh snapshot for <page-slug>`
- The `.dom-snapshots/` folder is local only — it is listed in `.gitignore` and must never be committed.

First-time setup: open `@solventum-dev` in Copilot Chat and type `Run the snapshot cache setup`. Or run `node scripts/setup-snapshot-cache.js` directly from the terminal.

## Delta PR review (solventum-reviewer)

The reviewer agent automatically determines whether a PR is a fresh push or a re-push:

- **Fresh PR** — full 18-point checklist, all 5 MCP tools.
- **Re-pushed PR (all prior checks passed)** — targeted delta review; only tools relevant to changed file types are run.
- **Re-pushed PR (prior failure)** — delta review plus mandatory re-run of all previously failed checks.

No change to how you invoke the agent — just say `Review PR #<number>`.

No setup needed — the updated `solventum-reviewer.agent.md` handles this automatically.

## Phase-based prompt library

For reusable framework workflows, see:

- `docs/PROMPTS.md`
- `.github/prompts/planning-framework-change.prompt.md`
- `.github/prompts/implement-framework-change-with-runbook.prompt.md`
- `.github/prompts/validate-framework-change.prompt.md`
- `.github/prompts/review-framework-pr.prompt.md`

## Adding a new agent

1. Create `.github/agents/<name>.agent.md`.
2. Add a narrative description to `docs/PROMPTS.md`.
3. Add transcript examples to `scripts/mcp/tests/agent-prompts.md`.
