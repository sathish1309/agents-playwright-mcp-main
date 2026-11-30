import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';
import 'dotenv/config';
import { MULESOFT_BASE_URL } from './fixtures/test-data/environments.js';
import { getSiteEnv, SITE_NAME } from './fixtures/test-data/sites.js';

const testDir = defineBddConfig({
  features: 'features/**/*.feature',
  steps: ['steps/**/*.steps.js', 'steps/api/fixtures.js', 'fixtures/index.js'],
});

const currentEnv = getSiteEnv(SITE_NAME, process.env.TEST_ENV ?? 'stage');
// browserstack-node-sdk requires BROWSERSTACK_USERNAME to authenticate, so its presence
// reliably signals a BrowserStack run. Page loads over the Local tunnel are slower than
// direct network access, so give BrowserStack runs materially more headroom than local/CI.
const isBrowserStackRun = !!process.env.BROWSERSTACK_USERNAME;
// Overridable so CI jobs that invoke `playwright test` more than once for the same
// report (e.g. regression.yml's functional + api steps) can write to distinct folders/
// files and merge them afterwards (scripts/merge-results.js) instead of the second run
// silently overwriting the first run's html report / results.json.
const htmlOutputFolder = process.env.PLAYWRIGHT_HTML_OUTPUT_DIR ?? 'playwright-report';
const jsonOutputFile = process.env.PLAYWRIGHT_JSON_OUTPUT_NAME ?? 'playwright-report/results.json';

export default defineConfig({
  testDir,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // BrowserStack remote sessions occasionally hit a transient idle-socket disconnect
  // between tests (e.g. "Socket idle from a long time" on browser.newContext) unrelated
  // to test correctness -- retry once there even outside CI, where retries default to 0.
  retries: isBrowserStackRun ? 1 : (process.env.CI ? 2 : 0),
  workers: process.env.CI ? 2 : undefined,
  timeout: isBrowserStackRun ? 120_000 : 90_000,
  reporter: process.env.CI
    ? [
        ['dot'],
        ['html', { open: 'never', outputFolder: htmlOutputFolder }],
        ['json', { outputFile: jsonOutputFile }],
      ]
    : [
        ['list'],
        ['html', { open: 'on-failure', outputFolder: 'playwright-report' }],
        ['json', { outputFile: jsonOutputFile }],
      ],
  use: {
    baseURL: process.env.BASE_URL ?? currentEnv.baseUrl,
    screenshot: currentEnv.capturePolicy?.screenshot ?? 'only-on-failure',
    trace: currentEnv.capturePolicy?.trace ?? 'retain-on-failure',
    video: currentEnv.capturePolicy?.video ?? 'off',
    actionTimeout: isBrowserStackRun ? 45_000 : 30_000,
    navigationTimeout: isBrowserStackRun ? 90_000 : 60_000,
  },
  expect: {
    timeout: isBrowserStackRun ? 45_000 : 30_000,
    toHaveScreenshot: {
      maxDiffPixels: 100,
      threshold: 0.2,
      animations: 'disabled',
    },
  },
  // BrowserStack cross-browser runs (Mac Tahoe Safari, iPad Pro 13 2025 Safari) do not use
  // a separate project list here: `browserstack-node-sdk` (see browserstack.yml +
  // package.json's *-browserstack scripts) transparently redirects these same local
  // projects' browser launches to the platforms declared in browserstack.yml. Do not add
  // a parallel connectOptions/wsEndpoint branch -- it double-remotes and drifts from the
  // single source of truth in browserstack.yml.
  projects: [
    {
      name: 'functional',
      use: { ...devices['Desktop Chrome'] },
      grepInvert: /@visual|@uses-real-data|@api/,
    },
    {
      name: 'visual',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      grep: /@visual/,
      snapshotDir: 'visual-baselines',
      retries: 0,
    },
    {
      name: 'visual-mobile',
      use: { ...devices['Pixel 7'] },
      grep: /@visual-mobile/,
      snapshotDir: 'visual-baselines',
      retries: 0,
    },
    {
      name: 'api',
      // API scenarios are BDD like everything else: they live in the generated
      // testDir and are selected by the @api tag. No browser launches because the
      // steps use the `request` fixture, never `page`.
      grep: /@api/,
      use: {
        baseURL: MULESOFT_BASE_URL,
      },
    },
  ],
});
