import * as path from 'path';
import { fileURLToPath } from 'url';
import { test as base } from './accessibility.fixture.js';

export { expect } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STABILIZER_CSS = path.resolve(__dirname, '../assets/visual-test-stabilizer.css');

/**
 * Visual stabilization fixture (v6).
 *
 * Provides `stabilizePage()`, called by visual steps immediately before
 * `toHaveScreenshot()` to settle the page before capture:
 *   1. Inject assets/visual-test-stabilizer.css (freezes CSS animations,
 *      hides scrollbars/timestamps/video/chat widgets/consent banners).
 *   2. Wait for in-flight network requests to settle (networkidle).
 *   3. Wait for web fonts to finish loading (document.fonts.ready).
 *
 * Not autouse: steps opt in by destructuring { stabilizePage }.
 */
export const test = base.extend({
	stabilizePage: async ({ page }, use) => {
		await use(async () => {
			await page.addStyleTag({ path: STABILIZER_CSS });
			// eslint-disable-next-line playwright/no-networkidle -- general-purpose settle wait
			await page.waitForLoadState('networkidle');
			// eslint-disable-next-line no-undef -- `document` is the browser global
			await page.evaluate(() => document.fonts.ready);
		});
	},
});
