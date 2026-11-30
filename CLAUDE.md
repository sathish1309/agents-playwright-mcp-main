# Solventum Test Framework — Guidelines for Claude / Sophie Code

This repository uses the Solventum Playwright BDD Framework (v6). The primary agent interface is GitHub Copilot (`.github/agents/`), but the underlying MCP server works with any MCP-compatible client including Claude Code and Sophie.

## MCP tools integration

Register the custom MCP server in your local Claude / Sophie settings. Claude Code and
Sophie use the `mcpServers` key:

```json
"mcpServers": {
  "solventum-framework": {
    "command": "node",
    "args": ["./scripts/mcp/server.js"]
  }
}
```

> **Note on config dialects:** This `mcpServers` block is for Claude Code / Sophie. VS Code
> Copilot uses a different schema in `.vscode/mcp.json` (top-level `servers` key with a
> `${workspaceFolder}` path) and starts the server automatically when the workspace opens.
> The two formats are intentionally different — do not copy the `.vscode/mcp.json` block
> into a Claude / Sophie config, or vice versa.

Full tool reference: `scripts/mcp/README.md`

## Key workflows

- **Writing tests:** See `.github/agents/solventum-tester.agent.md` for the tester agent system prompt and `.github/prompts/` for the scenario-authoring prompt library.
- **Modifying the framework:** See `.github/agents/solventum-dev.agent.md` for invariants and hard rules.
- **Reviewing a PR:** See `.github/agents/solventum-reviewer.agent.md` for the review checklist.

## Hard rules (apply regardless of platform)

- Never commit PNG baselines outside Docker (`npm run visual:update-baselines`).
- Never edit `playwright.config.js`, `fixtures/`, or `.github/workflows/` when assisting testers.
- Never hardcode SKUs, divisions, or search terms outside `fixtures/test-data/`.
- Run `npm run lint && npm run lint:scenarios` before committing scenario or step changes.

## Tech stack

Node.js 24 LTS, JavaScript (ESM), Playwright 1.61+, playwright-bdd 9+, @modelcontextprotocol/sdk
