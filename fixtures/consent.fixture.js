import { test as base } from 'playwright-bdd';

export { expect } from '@playwright/test';

const CONSENT_ACCEPT_SELECTOR = [
  '.securiti-accept-btn',
  '[aria-label*="Accept"]',
  'button:has-text("Accept All")',
  'button:has-text("Accept Cookies")',
  'button:has-text("I Accept")',
].join(', ');

/**
 * Auto-dismisses the Securiti.ai cookie consent banner before the next
 * action or assertion that needs it.
 *
 * Uses page.addLocatorHandler() - Playwright's purpose-built API for exactly
 * this scenario (Playwright's own docs use cookie-consent dismissal as the
 * canonical usage example). Playwright checks the registered locator before
 * every actionability-based action or auto-waiting assertion, invokes the
 * handler if it's visible, and - critically - waits for the locator to
 * become hidden again before letting the triggering action proceed.
 *
 * Note this is armed-but-dormant, not unconditional: per Playwright's docs,
 * "the handler is only called when you perform an action/assertion - if the
 * overlay becomes visible but you don't perform any actions, the handler
 * will not be triggered." A step that only reads page state with no
 * actionable interaction in between (e.g. a plain page.title() check) would
 * not trigger it. This is fine for the current step library - visual steps
 * hide the banner via injected CSS independently, and accessibility scans
 * already exclude the Securiti widget - but keep this in mind before adding
 * a new non-interactive assertion step that runs immediately after
 * navigation.
 *
 * This replaces the previous page.on('load', async () => ...) listener,
 * which was fire-and-forget: nothing awaited it, so a step immediately
 * after navigation could run before the banner was actually dismissed
 * (I7). addLocatorHandler closes this regardless of what triggers
 * navigation (page.goto(), a link click, etc.) since Playwright checks it
 * before any subsequent action, not just page.goto().
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addLocatorHandler(page.locator(CONSENT_ACCEPT_SELECTOR), async (locator) => {
      await locator.first().click({ timeout: 5_000 }).catch(() => {});
    });
    await use(page);
  },
});
