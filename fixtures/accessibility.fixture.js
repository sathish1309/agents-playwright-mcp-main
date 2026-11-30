import AxeBuilder from '@axe-core/playwright';
import { test as base } from './consent.fixture.js';

export { expect } from '@playwright/test';

/**
 * Accessibility fixture (v6).
 *
 * Provides `makeAxeBuilder()`, a factory returning an AxeBuilder instance
 * pre-configured with WCAG 2.1 AA rules. The Securiti.ai consent widget is
 * excluded from every scan - it is third-party and already auto-dismissed
 * by consent.fixture.js, so scanning it would only produce noise.
 *
 * Not autouse: steps opt in by destructuring { makeAxeBuilder } and calling
 * makeAxeBuilder().analyze().
 */

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
// A single comma-joined CSS selector - NOT an array. AxeBuilder.exclude()
// treats an array argument as an iframe descent chain, not a set of
// unrelated top-level selectors to exclude.
const CONSENT_WIDGET_EXCLUDE_SELECTOR = '[class*="securiti"], [id*="securiti"]';

export const test = base.extend({
	makeAxeBuilder: async ({ page }, use) => {
		await use(() =>
			new AxeBuilder({ page }).withTags(WCAG_TAGS).exclude(CONSENT_WIDGET_EXCLUDE_SELECTOR)
		);
	},
});
