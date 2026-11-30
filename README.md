# Solventum Playwright BDD Framework (v6)

AI-assisted, behaviour-driven end-to-end testing for **solventum.com** and partner sites
(e.g. Littmann). Non-technical
testers describe what they want to test in plain English; AI agents (GitHub Copilot,
Claude Code, or Sophie) turn that into runnable [Playwright](https://playwright.dev) tests
via [playwright-bdd](https://github.com/vitalets/playwright-bdd), backed by a local
Model Context Protocol (MCP) server that enforces the framework's rules.

## The three layers

1. **Authoring** — testers write plain-English scenarios as Markdown in `scenarios/`
   using the v5.1 structured template (scaffolded by the `@solventum-tester` agent and
   `.github/prompts/scenario-template.prompt.md`).
2. **Agents + MCP** — role-scoped agents in `.github/agents/` call the
   `solventum-framework` MCP server (`scripts/mcp/`), which lints scenarios, looks up
   test data, scans for PII, and generates Gherkin `.feature` files + step stubs. The
   server validates every input in Node — it is the real enforcement boundary, not the LLM.
   See [`scripts/mcp/README.md`](scripts/mcp/README.md) for the MCP tool inventory and
   validation contract.
3. **Execution** — `playwright-bdd` compiles `features/**/*.feature` + `steps/**/*.steps.js`
   into Playwright tests across the `functional`, `visual`, `visual-mobile`, and `api`
   projects, with optional BrowserStack cross-browser runs, PII scrubbing, and GitHub
   Pages reporting.

## Who uses it

| You are… | Start here |
|---|---|
| A **tester / BA / SME / product owner** | the `@solventum-tester` agent (`.github/agents/solventum-tester.agent.md`) |
| A **framework developer** | `.github/agents/solventum-dev.agent.md` |
| A **reviewer / team lead** | `.github/agents/solventum-reviewer.agent.md` + `.github/prompts/pr-checklist.prompt.md` |

> **Onboarding / training material** (how-to guides, scenario walkthroughs, architecture
> narrative, diagrams) is maintained **outside this repository** so it can evolve
> independently. This repo keeps the runnable framework, the agent/prompt definitions
> that drive it, and the baseline reference docs Copilot needs to see directly -
> `.github/copilot-instructions.md`, `docs/GLOSSARY.md`, `docs/FAQ.md`, and
> `docs/RUNBOOK_AUTHORING_GUIDE.md` - see `docs/PROMPTS.md` for the full prompt library.

Before writing or reviewing code in this repo, read
[`docs/coding-standards.md`](docs/coding-standards.md) — naming conventions, tag
taxonomy, step/fixture authoring rules, ESLint configuration, and Git/PR conventions.
For framework architecture and integration references, also see
[`docs/adr/`](docs/adr/),
[`docs/api-service-catalogue.md`](docs/api-service-catalogue.md), and
[`fixtures/test-data/README.md`](fixtures/test-data/README.md).

## Prerequisites

- **Node.js 24 LTS** (declared in `package.json` `engines`; see `.nvmrc`). Use
  `nvm use` (or equivalent) locally. The toolchain was migrated off Node 20 —
  see `docs/NODE24-UPGRADE.md`.
- A WebKit/Chromium-capable machine for local runs, or rely on CI.
- For visual baselines: **Docker** (baselines must be generated in the official
  Playwright image — never committed from a local host run).

## Quick start

```bash
nvm use             # respects .nvmrc (Node 24 LTS)
npm install
npm run lint              # ESLint
npm run lint:scenarios    # validate scenario Markdown
npm run test:smoke        # generate features + run @smoke functional tests
```

## Environment and site selection

Two independent env vars control what a run targets: `TEST_ENV` picks the tier, `SITE`
picks the brand/site. Both are optional - omitting either falls back to its default.

| Var | Options | Default |
|---|---|---|
| `TEST_ENV` | `prod-public`, `dev`, `qa`, `stage` | `stage` |
| `SITE` | `solventum`, `littmann`, `adobe-learning` | `solventum` |

`TEST_ENV` selects Publish-facing or public delivery routes only; AEM Author-tier
automation is intentionally out of scope for this framework.

| Tier | Route type | Auth model |
|---|---|---|
| `prod-public` | Live public CDN/Dispatcher route | No framework auth required |
| `dev` | Development Publish-facing route | Auth required |
| `qa` | QA Publish-facing route | Auth required |
| `stage` | Stage Publish-facing route | Auth required |

```bash
npx playwright test                                # solventum, stage
SITE=littmann TEST_ENV=qa npx playwright test       # littmann, qa
TEST_ENV=stage npx playwright test                  # solventum, stage
```

`npm run test:smoke`, `npm run test:regression`, and `npm run test:visual` iterate every
multi-env site (`MULTI_ENV_SITES` in `fixtures/test-data/sites.js`) automatically via
`scripts/run-multi-site-suite.js` - you don't need to set `SITE` yourself to cover
Solventum and Littmann in one command.

## Key npm scripts

| Script | Purpose |
|---|---|
| `npm run lint` | ESLint over all `.js` |
| `npm run lint:scenarios` | Validate `scenarios/**/*.md` against the v5.1 template |
| `npm run bddgen` | Generate Playwright tests from `features/**/*.feature` |
| `npm run test:smoke` | `bddgen` + `@smoke` functional tests |
| `npm run test:regression` | `bddgen` + `@regression` functional tests |
| `npm run test:a11y` | `bddgen` + `@accessibility` functional tests |
| `npm run test:visual` | `bddgen` + `@visual-smoke` on visual / visual-mobile projects |
| `npm run visual:update-baselines` | Regenerate visual baselines **inside Docker** |
| `npm run test:mcp` | MCP server unit + integration tests |

## Repository layout

```
scenarios/        Plain-English scenario Markdown (tester-authored)
features/         Generated Gherkin (.feature) — created by the agent
steps/            Step definitions (playwright-bdd createBdd dialect)
fixtures/         Playwright fixtures + single-source-of-truth test-data/ (see fixtures/test-data/README.md)
scripts/          Lint, scrub, report scripts + scripts/mcp/ (MCP server)
docs/             Framework docs - glossary, FAQ, prompt library, runbook authoring guide
.github/agents/   Copilot agent definitions (tester / dev / reviewer)
.vscode/          MCP server registration + recommended extensions
```

## IDE setup

Open the repo in VS Code and accept the **recommended extensions** prompt
(`.vscode/extensions.json`). The `solventum-framework` MCP server starts automatically
via `.vscode/mcp.json`. Claude Code / Sophie users register the server per `CLAUDE.md`
(note: a different config schema than `.vscode/mcp.json`).

## Continuous integration

| Workflow | Trigger | What it runs |
|---|---|---|
| `smoke.yml` | push / PR to main, develop | ESLint, scenario lint, MCP tests, `@smoke` |
| `regression.yml` | nightly + dispatch | `@regression` functional + API, PII scrub, email/Teams notify |
| `visual.yml` | develop/main + nightly | `@visual-smoke` on visual / visual-mobile projects |
| `pages.yml` | after Regression Tests | Builds and deploys the GitHub Pages report index |

## Operational runbooks

Step-by-step procedures for the situations the team actually hits in CI. All live under
`docs/runbooks/` and describe this repository's workflows as they exist on this branch.

| Runbook | Use it when |
|---|---|
| [Smoke failure triage](docs/runbooks/smoke-failure-triage.md) | A `smoke.yml` run went red and you need to tell a real regression from a flake |
| [Regression failure triage](docs/runbooks/regression-failure-triage.md) | The nightly `regression.yml` run failed and you're working from the Teams/email alert |
| [Visual baseline update](docs/runbooks/visual-baseline-update.md) | `visual.yml` reports a screenshot diff and you need to decide whether to regenerate baselines |
| [API credential expiry](docs/runbooks/api-credential-expiry.md) | API tests fail with 401/403 and a secret needs rotating |
| [New scenario authoring](docs/runbooks/new-scenario-authoring.md) | You're taking a test idea from plain language to a merged PR |
| [Emergency pipeline bypass](docs/runbooks/emergency-pipeline-bypass.md) | A gate must be bypassed under time pressure — and who has to approve it |
| [Trigger manual regression](docs/runbooks/trigger-manual-regression.md) | You need a regression or visual run now, without waiting for the schedule |

To write or amend a runbook, follow `docs/RUNBOOK_AUTHORING_GUIDE.md`.

## Contributing

Branch off `develop` and keep changes scoped. The Husky pre-commit hook runs ESLint and the
scenario linter and blocks PNG baselines committed outside Docker, so run
`npm run lint && npm run lint:scenarios` before pushing. Framework modifications follow the
invariants in `.github/agents/solventum-dev.agent.md`.
