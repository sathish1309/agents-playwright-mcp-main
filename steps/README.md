# Step definitions — structure & reuse

playwright-bdd loads **every** file matched by `steps/**/*.steps.js` (see
`defineBddConfig` in `playwright.config.js`) into **one global step registry**.
Folder layout is for humans only — a step defined anywhere is usable by every
feature. That single fact is what lets us avoid duplicating "click a button" or
"enter text" steps: write the step **once, parameterised**, and reuse it
everywhere.

## Layout

```
steps/
  common/        Generic, app-agnostic, PARAMETERISED steps. Reused everywhere.
    interactions.steps.js   click / type / select / check     (data entry)
    navigation.steps.js     go to homepage / division / labeled page  (navigation)
    assertions.steps.js     see / not see / title / url        (validation)
  pages/         App- or page-specific steps + their page objects, grouped by
                 feature area — one folder per area, no bare files directly
                 under pages/.
    <feature-area>/          e.g. search/, navigation/, cart/
      <area>.steps.js        thin steps that delegate to a page object
      <Area>.page.js         page object: owns the locators for that area
  api/           Request-context steps (no browser). Own BDD test in api/fixtures.js,
                 clients/ per service, features in features/api/
  visual/       visual-regression steps (screenshot baselines)
```

> Only `*.steps.js` files are auto-loaded as steps. Page objects are named
> `*.page.js` so they are imported by steps, **not** registered as steps.

## One folder per feature area under `pages/`

Every entry under `steps/pages/` lives inside a `<feature-area>/` folder (e.g.
`search/`, `navigation/`, `cart/`) — never as a bare file directly under
`pages/`. This keeps the directory from becoming one large flat list as the
page-object library grows. Name the folder after an existing scenario domain
tag when one exists (e.g. a scenario tagged `@search` → `pages/search/`);
otherwise pick a short, accurate kebab-case name for the app area the page
object covers.

## The reuse rule

Before writing a new step, check whether a `common/` step already covers it.
Because the **locator and the value are parameters**, one definition serves many
cases:

```gherkin
When I click the "Search" button
When I click the "Add to cart" button     # same step definition
When I enter "N95 mask" into the "Search" field
```

playwright-bdd / Cucumber **throws on a duplicate step definition**, so you
*cannot* paste the same phrasing twice — that error is the forcing function that
keeps steps DRY. If you feel the urge to copy a step and tweak a selector, that's
the signal to parameterise instead.

## Keep locators out of `common/`

`common/` steps resolve elements by **ARIA role / accessible name**
(`getByRole`, `getByLabel`, `getByText`) — never raw CSS/XPath. This keeps them
app-agnostic. When a step genuinely needs an app-specific selector or a
multi-action flow, put the selectors in a **page object** and write a thin
page-specific step that delegates to it:

```js
// steps/pages/search/SearchPage.page.js
export class SearchPage {
  constructor(page) { this.page = page; }
  results = () => this.page.getByTestId('search-results');
  async search(term) {
    await this.page.getByRole('searchbox').fill(term);
    await this.page.getByRole('button', { name: 'Search' }).click();
  }
}

// steps/pages/search/search.steps.js
import { createBdd } from 'playwright-bdd';
import { SearchPage } from './SearchPage.page.js';
const { When, Then } = createBdd();

When('I search for the test SKU', async ({ page }) => {
  await new SearchPage(page).search(/* value from fixtures/test-data */);
});
```

So: **selector changes are one edit in the page object**, and steps stay
declarative.

**A real, in-repo example of this pattern:** `steps/pages/SearchBarUrlHandlingPage.page.js` +
`steps/pages/search-bar-url-handling.steps.js`. Use it as the copyable reference instead of
inventing a new shape from scratch.

## Test data & domain words come from fixtures

Never inline a SKU, division, search term, or URL in a step (framework
invariant: test data is centralised in `fixtures/test-data/`). `navigation.steps.js`
already resolves division labels to `fixtures/test-data/divisions.js` and page
labels to `urls.js`.

For frequently-used domain words, register a **custom Cucumber parameter type**
so the value is injected already-resolved. The `{division}` type ships in
`steps/common/parameter-types.steps.js` and is used by `navigation.steps.js`
(`Given I am on the {division} division page`). Define new ones the same way — in
a `*.steps.js` file (so it loads) using `defineParameterType` from `playwright-bdd`:

```js
import { defineParameterType } from 'playwright-bdd';
import { DIVISIONS, DIVISION_BY_KEY } from '../../fixtures/test-data/divisions.js';

defineParameterType({
  name: 'division',
  regexp: DIVISIONS.map((d) => d.navLabel).join('|'),
  transformer: (label) =>
    DIVISIONS.find((d) => d.navLabel === label) ?? DIVISION_BY_KEY[label.toLowerCase()],
});
// → Given('I am on the {division} page', async ({ page }, division) => page.goto(division.slug));
```

## Checklist when adding steps

1. Does a `common/` step already match? Reuse it (adjust the scenario wording).
2. New generic interaction/assertion → add to the right `common/` file, parameterised.
3. App-specific → page object in `steps/pages/<feature-area>/*.page.js` + a thin delegating step.
4. Values from `fixtures/test-data/`, never inline.
5. `npm run lint` must pass; `npx bddgen` must regenerate without "ambiguous /
   duplicate step" errors.

## Multi-site test data

Page/URL data is per-site, not global. `urls.js` is Techno's; `littmann-urls.js` is
Littmann's - they mirror the same shape (a `*_URLS` object, a `*_PAGE_LABELS` map, a
`resolve*PageUrl()` function) but are never merged into one file, because each site's
page/nav structure is independent (Littmann has no division model). The label-based
navigation step (`Given I navigate to the "..." page`) picks the right file automatically
based on `SITE_NAME` from `sites.js` - you don't need a new step per site.

Adding a new site's page data: create `fixtures/test-data/<site>-urls.js` mirroring
`littmann-urls.js`'s shape, then add its resolver to the `PAGE_RESOLVERS` map in
`steps/common/navigation.steps.js`.

## Authoring-time reuse check

Run `match_scenario_steps` before generating a feature skeleton when you are writing a new scenario. It classifies each line as reused, near-match, or new so you can align the wording with the existing step library early.

## Step files run in Node.js, not the browser

Step definitions execute in the Node.js test process. `document`, `window`, and
`navigator` are browser globals and are not defined in this context — referencing them
directly in a step file is an ESLint `no-undef` error, not a framework bug. To inspect
page-side state, run the code inside the browser via `page.evaluate()`. The callback
passed to `page.evaluate()` still runs in Node.js as far as ESLint's static analysis is
concerned, so referencing a browser global inside it also needs a narrowly-scoped
`// eslint-disable-next-line no-undef` comment on that line:

```javascript
Then('the user agent should contain {string}', async ({ page }, fragment) => {
  // eslint-disable-next-line no-undef -- `navigator` is the browser global
  const userAgent = await page.evaluate(() => navigator.userAgent);
  expect(userAgent).toContain(fragment);
});
```

Never add a file-level `/* global navigator, document */` comment to work around this —
that suppresses the signal repo-wide instead of on the one line that legitimately needs
it. The narrowly-scoped, line-level `eslint-disable-next-line` is the accepted pattern.
For a real-repo example of `page.evaluate()` with a browser global, see
`fixtures/visual.fixture.js`.

## Avoid literal parentheses/regex metacharacters in step text

Cucumber expressions treat `()`, `{}`, and a few other characters as pattern syntax, not
literal text. Writing a bare, unquoted domain or value directly into a Given/When/Then
line — e.g. `Then the application remains on the Techno domain (www.demowebshop.tricentis.com)` —
will fail to match at runtime because playwright-bdd treats the parentheses as an
optional-text group, not literal characters.

Before writing a new assertion step with a literal value in it, check whether an
existing parameterized step already covers it — e.g.
`Then the URL should contain {string}` (`steps/common/assertions.steps.js`) already
covers a domain-in-URL check, with the value passed as a quoted `{string}` argument
instead of embedded in the step's pattern text. Run `match_scenario_steps` on your
scenario file before authoring new steps to catch this automatically.
