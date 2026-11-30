import { test as base } from './visual.fixture.js';
import { getMaskSelectors } from './pii-mask-selectors.js';

export { expect } from '@playwright/test';

/**
 * PII mask fixture (autouse: true on all projects).
 *
 * Adds a global set of locators to mask in every screenshot, on every
 * environment — including prod-public — as defence-in-depth alongside the
 * artifact scrubber (scripts/scrub-artifacts.js). The scrubber can only
 * redact text; it cannot redact PII rendered as pixels inside a screenshot,
 * so this fixture is the only layer that protects visual baselines.
 */

export const test = base.extend({
  _piiMask: [
    async ({ page }, use) => {
      // _piiMaskLocators is a page-level property for visual steps to spread into mask arrays.
      // Usage in visual step: mask: [...(page._piiMaskLocators ?? []), ...otherLocators]
      // This is intentional side-channel — visual.steps.js reads this in every screenshot step.
      page._piiMaskLocators = getMaskSelectors().map((s) => page.locator(s));
      await use();
    },
    { auto: true },
  ],
});
