/**
 * playwright.fixtures.config.js - config for real-browser fixture-chain
 * regression tests (fixtures/tests/*.spec.js). These are plain
 * @playwright/test specs, not BDD step files: they exercise fixture
 * behavior directly with a real Chromium browser, independent of
 * the features/** /*.feature glob. Kept separate from the main playwright.config.js
 * (wired to defineBddConfig, only discovers generated BDD spec files) and
 * from scripts/mcp/tests/playwright.mcp.config.js (which intentionally
 * never imports playwright-bdd or any fixtures/*.fixture.js file).
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.js',
  fullyParallel: true,
  timeout: 30_000,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
  },
});
