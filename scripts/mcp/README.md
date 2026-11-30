# solventum-framework MCP Server

A local MCP server bundled with the Solventum Playwright BDD framework. Spawned automatically by VS Code Copilot via `.vscode/mcp.json`. No global install or daemon required.

## Quick start

```bash
npm run mcp:inspect    # Opens the MCP Inspector to test tools interactively
npm run mcp:dev        # Run the server directly (debugging)
npm run test:mcp       # Run all MCP unit and integration tests
```

## Tool inventory

| Tool | Purpose |
|---|---|
| `lint_scenario` | Validate scenario Markdown against the v5.2 template (including the required `# <Feature Title>` heading and hardcoded-hostname check) |
| `validate_environment` | Confirm TEST_ENV is valid and return its config; accepts optional `site` param (e.g. `"littmann"`) to resolve the site-specific baseUrl |
| `lookup_division` | Look up a division by key or nav label |
| `lookup_test_data` | Return test data from fixtures/test-data/ by category (`skus`, `search-terms`, `navigation`, `divisions`, `environments`, `sites`, `littmann-urls`) |
| `scan_pii_patterns` | Scan text or a file for PII pattern matches |
| `summarise_results_json` | Parse a Playwright results.json into stats + scenario list |
| `diagnose_test_failure` | Return a categorized, detailed diagnosis (root-cause category, locator detail, full error text) for one or more failed scenarios in a results.json; for selector-change failures, also locates candidate step-definition and feature-invocation lines — suggest-only, never applies a fix or invents a replacement locator |
| `generate_feature_skeleton` | Return .feature content (real Feature title, `And`-collapsed steps) + step stubs from a v5.2 scenario file |
| `suggest_scenario_template` | Return a filled-in v5.2 scenario template; pass `featureTitle` when starting a brand-new file to prepend the required `# <Feature Title>` heading |
| `check_baseline_origin` | Check staged PNGs for non-Docker origin |
| `check_securiti_consent` | Scan files for OneTrust selector regressions |
| `diff_scenarios_vs_features` | List orphan scenarios and orphan feature files |
| `find_duplicate_scenarios` | Flag scenario pairs whose Actions + Expected Results overlap (likely semantic duplicates) |
| `match_scenario_steps` | Classify a scenario's lines against the live step catalog as reused / near-match / new, with an `advice` field routing genuinely new lines to `steps/common/*` or a `steps/pages/*.page.js` page object |

## Recommended authoring order

1. Author the scenario Markdown, then `lint_scenario`.
2. Run `match_scenario_steps` on it. Rewrite any **reused**/**near** line using the
  canonical wording it reports — do not invent new phrasing for something the framework
  already covers.
3. Run `generate_feature_skeleton` only for lines it still reports as genuinely **new**.
  For a scenario under `scenarios/ui/`, a new app-specific step is scaffolded as a thin
  delegating step plus a companion page object (`suggestedPageObjectPath`,
  `pageObjectStubs`) — write both files, not just the step file.

All tools are read-only or generate-content-only. **No MCP tool writes to disk.**

## Adding a new tool

1. Create `scripts/mcp/tools/<tool-name>.js`. Export `async function <toolName>(input)`.
2. Import and register in `scripts/mcp/server.js`.
3. Write a test in `scripts/mcp/tests/<tool-name>.test.js` (happy path + at least one rejection case).
4. Run `npm run test:mcp` — must pass.
5. Update this README's tool inventory table.

## Authoring-time reuse check

When drafting a scenario, run `match_scenario_steps` first so wording reuses existing steps instead of drifting into duplicates. If a line is new, promote it to the right step area:

1. Generic interaction or assertion - `steps/common/`
2. Page-specific flow - `steps/pages/`
3. API request/response - `steps/api/`
4. Frequent domain term - custom parameter type plus `fixtures/test-data/`

## Validation contract

A tool throws an `MCPValidationError` internally for bad input, then catches at its own
boundary and **returns** the standard error object (never throws out of the exported
function):
```json
{ "error": "message", "code": "ERROR_CODE", "advice": "how to fix", "attempted": {} }
```
Use the `makeError(code, message, advice, attempted)` helper in `lib/errors.js` for every
non-throwing failure return so the shape stays consistent. Error codes live in
`ERROR_CODES`.

## Security model

File access in tools is gated by `lib/path-guard.js`:

- `assertPathInScope(inputPath)` resolves the path, rejects anything outside the workspace
  or the `ALLOWED_ROOTS` allowlist, and **re-checks after `realpathSync`** so a symlink
  inside an allowed root cannot redirect access outside scope. Comparison is
  case-insensitive on Windows/macOS.
- `assertFileSize(path)` enforces a shared 10 MB read cap; tools that walk many files skip
  oversized entries instead of loading them.
- `lib/git-helpers.js` runs git via `execFile` with an exact-match command allowlist (no
  shell), so there is no argument-injection surface.

## Known limitations

- `lookup_test_data` caches the imported module after the first call. Env-var overrides (e.g. `ALGOLIA_TEST_SKU`) are read at import time and will not change between calls in a long-lived process.
