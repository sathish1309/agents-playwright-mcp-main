'use strict';

const assert = require('node:assert/strict');
const { Linter } = require('eslint');
const rule = require('../no-direct-locator-in-page-steps.js');

const linter = new Linter();
linter.defineRule('local/no-direct-locator-in-page-steps', rule);

const baseConfig = {
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
  rules: { 'local/no-direct-locator-in-page-steps': 'error' },
};

function lint(code, filename) {
  return linter.verify(code, baseConfig, { filename });
}

// Invalid: direct locator call inside a steps/pages/*.steps.js file.
const invalidMessages = lint(
  `
    import { createBdd } from 'playwright-bdd';
    const { When } = createBdd();
    When('...', async ({ page }) => {
      await page.getByRole('button', { name: 'Search' }).click();
    });
  `,
  'C:/repo/steps/pages/search.steps.js'
);
assert.equal(
  invalidMessages.length,
  1,
  'expected exactly one violation for a direct getByRole call'
);
assert.equal(invalidMessages[0].messageId, 'directLocator');

// Valid: delegates to a page object instead of calling page.* directly.
const validMessages = lint(
  `
    import { createBdd } from 'playwright-bdd';
    import { SearchPage } from './SearchPage.page.js';
    const { When } = createBdd();
    When('...', async ({ page }) => {
      await new SearchPage(page).search();
    });
  `,
  'C:/repo/steps/pages/search.steps.js'
);
assert.equal(validMessages.length, 0, 'expected no violations when delegating to a page object');

// Out of scope: steps/common/*.steps.js is not covered by this rule (ARIA-only steps are
// expected to call page.getByRole/getByLabel/getByText directly — that is the framework's
// own documented common/ pattern, not a violation).
const commonMessages = lint(
  `
    import { createBdd } from 'playwright-bdd';
    const { When } = createBdd();
    When('I click the {string} button', async ({ page }, name) => {
      await page.getByRole('button', { name }).click();
    });
  `,
  'C:/repo/steps/common/interactions.steps.js'
);
assert.equal(
  commonMessages.length,
  0,
  'expected the rule to be scoped to steps/pages/*.steps.js only'
);

// Out of scope: a *.page.js file itself is never linted by this rule (it owns locators).
const pageObjectMessages = lint(
  `
    export class SearchPage {
      constructor(page) { this.page = page; }
      async search() {
        await this.page.getByRole('searchbox').fill('x');
      }
    }
  `,
  'C:/repo/steps/pages/SearchPage.page.js'
);
assert.equal(pageObjectMessages.length, 0, 'expected the rule to ignore *.page.js files');

console.log('no-direct-locator-in-page-steps: all checks passed (4/4)');
