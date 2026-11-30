# Glossary

Terms used throughout this repository that a newcomer won't pick up from reading code
alone. Deliberately short - each entry links to the real source of truth instead of
duplicating it. See [FAQ.md](FAQ.md) for "why" questions.

## BDD / Gherkin

Behavior-Driven Development: scenarios are written in a structured, mostly plain-English
format (**Given**/**When**/**Then** - Gherkin) that both humans and Playwright can read.
In this repo, testers write a simpler Markdown scenario
(`.github/prompts/scenario-template.prompt.md`) that an agent converts into a real
`.feature` file.

## playwright-bdd / global step registry

[`playwright-bdd`](https://github.com/vitalets/playwright-bdd) compiles `.feature` files
and step definitions into runnable Playwright tests. Every file matching
`steps/**/*.steps.js` is loaded into one global registry - a step defined anywhere is
usable by any feature, regardless of folder. See [steps/README.md](../steps/README.md) for
the full reuse rule and layout.

## MCP (Model Context Protocol)

The protocol the `solventum-framework` MCP server (`scripts/mcp/`) uses to expose
framework tools - scenario linting, test-data lookup, PII scanning, feature-file
generation, test-failure diagnosis and locator lookup - to AI agents. The server is the
real enforcement boundary: it validates every input in Node, not the LLM. Full tool
reference: [scripts/mcp/README.md](../scripts/mcp/README.md).

## Fixtures

Playwright's mechanism for injecting reusable setup/teardown (page state, auth, consent
dismissal, PII masking) into a test without repeating it per file. This repo's fixtures
live in [fixtures/](../fixtures/), with all centralized test data (SKUs, divisions,
search terms, site URLs, environment configs) under [fixtures/test-data/](../fixtures/test-data/) - single sources of truth other files import from, never hardcode.

## Tags

Every scenario carries one or more `@tag`s controlling which suite it runs in and what
data-discipline rules apply. The enforced whitelist lives in
[fixtures/test-data/tags.js](../fixtures/test-data/tags.js) (see [docs/RUNBOOK_AUTHORING_GUIDE.md](RUNBOOK_AUTHORING_GUIDE.md) for why it's a whitelist, not a free-text field); the human-readable reference table with descriptions and matching npm scripts is `.github/prompts/scenario-template.prompt.md`'s "Tag reference" section - see that table rather than this glossary duplicating it.

## Environments (`prod-public` / `dev` / `qa` / `stage`)

The `TEST_ENV` variable selects which tier a run targets; each site (`SITE`) resolves to
a different base URL per tier via [fixtures/test-data/sites.js](../fixtures/test-data/sites.js)'s `getSiteEnv()`. `stage` is the default. `prod-public` targets the real, public site and needs no auth. See the README's "Environment and site selection" section for the full table.

## Divisions / SKUs

Solventum's five business divisions (Medical, Oral Care, Health Information & Technology,
Purification & Filtration, Patients & Consumers) and their product SKUs are centralized
in [fixtures/test-data/divisions.js](../fixtures/test-data/divisions.js) and [fixtures/test-data/skus.js](../fixtures/test-data/skus.js) - never hardcode a division name, nav label, or SKU string directly in a scenario or step file.

## Securiti.ai vs. OneTrust

This framework's cookie-consent banner is dismissed via **Securiti.ai** selectors
([fixtures/consent.fixture.js](../fixtures/consent.fixture.js)) - the site migrated off an older tool, **OneTrust**, as part of the v5.1 framework rewrite. Any reference to OneTrust selectors in fixtures, visual steps, or CSS is a regression, not a valid alternative; the
`check_securiti_consent` MCP tool scans for exactly this.
