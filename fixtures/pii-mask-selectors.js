/**
 * pii-mask-selectors.js — pure selector lists for the PII mask fixture.
 *
 * Deliberately has NO dependency on playwright-bdd or any fixture chain file,
 * so it can be unit-tested directly by the non-browser MCP test harness
 * (scripts/mcp/tests/playwright.mcp.config.js), which intentionally never
 * imports playwright-bdd.
 */

/** Always masked, on every environment: generic account/profile indicators. */
export const ALWAYS_MASK_SELECTORS = [
  '[data-testid*="user-name"]',
  '[data-testid*="account"]',
  '.user-profile',
  '[aria-label*="account"]',
  '[aria-label*="profile"]',
];

/**
 * Sensitive-field selectors: password/email/user inputs and any element
 * explicitly marked personal/private/sensitive. Applied on every
 * environment, including prod-public (I1 fix) — screenshots can capture
 * authenticated or dynamic personal content there too, and the post-hoc
 * artifact scrubber (scripts/scrub-artifacts.js) cannot redact pixels.
 */
export const SENSITIVE_MASK_SELECTORS = [
  'input[type="password"]',
  'input[name*="email"]',
  'input[name*="user"]',
  '[class*="personal"]',
  '[class*="private"]',
  '[data-sensitive="true"]',
];

/**
 * All selectors to mask in every screenshot, on every environment.
 * @returns {string[]}
 */
export function getMaskSelectors() {
  return [...ALWAYS_MASK_SELECTORS, ...SENSITIVE_MASK_SELECTORS];
}
