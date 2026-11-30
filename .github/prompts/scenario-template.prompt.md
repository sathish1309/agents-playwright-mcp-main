# v5.2 Scenario Template

Copy this into a new file under `scenarios/<area>/<name>.md`. The file must start with a
`# <Feature Title>` heading (sentence case — capitalize the first word and proper
nouns/acronyms only, e.g. `# Akeneo PIM API`, not `# Akeneo Pim Api`). One heading per
file — one scenario markdown file compiles to exactly one `.feature` file. All sections
except **Test Data** and **Out of Scope** are required. Run `npm run lint:scenarios`
before committing.

```markdown
# <Feature Title — sentence case, e.g. "Search bar URL handling">

## Scenario: <one-line title describing what the test verifies>

**Tags:** @smoke @navigation @uses-synthetic-data
**Environment:** stage
**Preconditions:**
  - The Solventum homepage is accessible

**Test Data:** (optional)
  - Search query: wound care

**Actions:**
  1. Navigate to the Solventum homepage
  2. Click the Medical link in the main navigation

**Expected Results:**
  - The URL contains /medical/
  - The page displays a level 1 heading

**Out of Scope:** (optional)
  - Visual appearance of the Medical page
```

## Environment values

| Value | Target | Auth required |
|---|---|---|
| `prod-public` | https://www.solventum.com | No |
| `dev` | https://dev.solventum.com | Yes - add `@uses-synthetic-data` or `@uses-real-data` |
| `qa` | https://qa.solventum.com | Yes — add `@uses-synthetic-data` or `@uses-real-data` |
| `stage` | https://stage.solventum.com | Yes — add `@uses-synthetic-data` or `@uses-real-data` |

## Site field (optional)

Add `**Site:**` to a scenario block when it targets a site other than Solventum. Omitting
`**Site:**` defaults to `solventum`.

| Site | Base URL (`prod-public`) | Notes |
|---|---|---|
| `solventum` | https://www.solventum.com | Supports all environment tiers above (default) |
| `littmann` | https://www.littmann.com | Supports all environment tiers above |
| `adobe-learning` | https://learning.solventum.com | Single URL - same regardless of Environment |

Cross-site steps (for a scenario that must visit a site other than its own `**Site:**`):

```gherkin
Given I am on the littmann site
Given I am on the adobe-learning site at "/some/path"
Given I am on the littmann site at the "Hear the Difference" page
```

## Hardcoded URL / hostname rule

Scenario prose (Preconditions, Actions, Expected Results) must never contain a literal
`https://` URL **or** a bare site hostname (e.g. `solventum.com`). Both are the same
hardcoded-value smell. Use a site/page-label step, a `<domain>/<site>` Examples
placeholder (Scenario Outline), or a `fixtures/test-data/` value instead.

`npm run lint:scenarios` rejects both forms.

## `generate_feature_skeleton` — `And`-collapsing

When a scenario has multiple Preconditions, multiple Actions, or multiple Expected
Results, `generate_feature_skeleton` automatically emits the first line of each group
with its Gherkin keyword (`Given`/`When`/`Then`) and every subsequent line in that
group with `And`. Authors write natural prose in the markdown — they do **not** write
`And` themselves.

## Scenario Outline (multiple values, one scenario)

Add an optional `**Examples:**` markdown table to a scenario block when the *same*
Actions/Expected Results should run against 2+ values and only that value changes —
most commonly `site`. Its presence is the only trigger: no new `**Site:**` value like
`outline` is needed. Reference each column with a `<name>` placeholder anywhere in
Preconditions/Actions/Expected Results (bare or inside a quoted string — both work).

`**Site:**` and an Examples column literally named `site` are **mutually exclusive** —
one pins a single site, the other varies it per row. Omit `**Site:**` entirely when
using a `site` Examples column.

```markdown
## Scenario: Search bar treats a full URL as plain text, not a navigation target

**Tags:** @smoke @search @uses-synthetic-data
**Environment:** stage

**Preconditions:**
  - I am on the <site> site at the "Home" page

**Actions:**
  1. I enter the external-URL search probe into the search bar
  2. I click the "Search" button

**Expected Results:**
  - I should see "No results found"
  - the URL should contain "<domain>"

**Examples:**
  | site      | domain        |
  |-----------|---------------|
  | solventum | solventum.com |
  | littmann  | littmann.com  |
```

`generate_feature_skeleton` emits this as a real Gherkin `Scenario Outline:` +
`Examples:` table (one Playwright test case per row). `lint_scenario` rejects a
`<placeholder>` with no matching column, a column nobody references, a ragged table, a
table with no data rows, and the `**Site:**`/`site`-column contradiction above.

Before proposing an Outline, check whether the framework already normalizes the
difference you were about to branch on — for example, cookie-consent dismissal
(`fixtures/consent.fixture.js`) runs automatically on every UI test regardless of site,
so "for Littmann, accept the cookie banner" usually needs no scenario text at all. Only
fall back to separate `## Scenario:` blocks when the *steps themselves* genuinely differ
per value — a Cucumber Outline reuses identical steps for every Examples row.

## Step reuse and page objects

Before finalizing a scenario's wording, check whether `steps/common/*` already covers
each line — run `match_scenario_steps` and use the canonical phrasing it reports for
anything classified as reused or near. A genuinely new UI action that needs an
app-specific selector (not a generic ARIA-resolved interaction) becomes a page-object
method under `steps/pages/*.page.js`, not a direct `page.*` call — see `steps/README.md`.

## Tag reference

| Tag | Purpose | Run command |
|---|---|---|
| `@uses-synthetic-data` | Required when Environment is `dev`, `qa`, or `stage` | - |
| `@visual` | Desktop screenshot regression | — |
| `@visual-mobile` | Mobile screenshot regression | — |
| `@visual-smoke` | Visual subset run by CI and `npm run test:visual` | `npm run test:visual` |
| `@data-discipline` | Data-governance marker seen in some PR reviews (exact required-when rule not yet formalized — confirm with your reviewer/governance process before assuming it's needed) | — |
