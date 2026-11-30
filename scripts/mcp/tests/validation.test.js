import { test, expect } from '@playwright/test';
import { lintScenario } from '../tools/lint-scenario.js';
import { validateEnvironment } from '../tools/validate-environment.js';
import { lookupDivision } from '../tools/lookup-division.js';
import { lookupTestData } from '../tools/lookup-test-data.js';
import { summariseResultsJson } from '../tools/summarise-results-json.js';
import { scanPiiPatterns } from '../tools/scan-pii-patterns.js';
import { generateFeatureSkeleton } from '../tools/generate-feature-skeleton.js';
import { suggestScenarioTemplate } from '../tools/suggest-scenario-template.js';
import { checkSecuritiConsent } from '../tools/check-securiti-consent.js';

test.describe('MCP Tool Validation — rejection cases', () => {

  test('lint_scenario: path traversal rejected', async () => {
    const result = await lintScenario({ path: '../../etc/passwd' });
    expect(result.code).toBe('PATH_OUTSIDE_WORKSPACE');
  });

  test('lint_scenario: path outside allowed roots rejected', async () => {
    const result = await lintScenario({ path: 'playwright.config.js' });
    expect(result.code).toBe('PATH_OUTSIDE_SCOPE');
  });

  test('lint_scenario: null path returns INVALID_INPUT', async () => {
    const result = await lintScenario({ path: null });
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('validate_environment: unknown env returns valid=false', async () => {
    const result = await validateEnvironment({ env: 'production' });
    expect(result.valid).toBe(false);
    expect(result.advice).toContain('prod-public');
  });

  test('validate_environment: empty string returns INVALID_INPUT', async () => {
    const result = await validateEnvironment({ env: '' });
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('validate_environment: unknown site returns valid=false with advice', async () => {
    const result = await validateEnvironment({ env: 'prod-public', site: 'unknown-brand' });
    expect(result.valid).toBe(false);
    expect(result.advice).toContain('Unknown site');
    expect(result.advice).toContain('solventum');
  });

  test('validate_environment: valid site + valid env returns config with site baseUrl', async () => {
    const result = await validateEnvironment({ env: 'prod-public', site: 'littmann' });
    expect(result.valid).toBe(true);
    expect(result.config.baseUrl).toContain('littmann.com');
  });

  test('validate_environment: valid site + unknown env returns valid=false', async () => {
    const result = await validateEnvironment({ env: 'production', site: 'littmann' });
    expect(result.valid).toBe(false);
    expect(result.advice).toContain('prod-public');
  });

  test('validate_environment: dev env returns requiresAuth=true', async () => {
    const result = await validateEnvironment({ env: 'dev' });
    expect(result.valid).toBe(true);
    expect(result.config.requiresAuth).toBe(true);
  });

  test('lookup_division: no key or navLabel returns INVALID_INPUT', async () => {
    const result = await lookupDivision({});
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('lookup_division: unknown key returns error with advice', async () => {
    const result = await lookupDivision({ key: 'does-not-exist' });
    expect(result.error).toBeTruthy();
    expect(result.advice).toContain('medical');
  });

  test('lookup_test_data: invalid category rejected', async () => {
    const result = await lookupTestData({ category: 'secrets' });
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('lookup_test_data: sites category returns VALID_SITES array', async () => {
    const result = await lookupTestData({ category: 'sites' });
    expect(result.data.VALID_SITES).toContain('solventum');
    expect(result.data.VALID_SITES).toContain('littmann');
  });

  test('lookup_test_data: littmann-urls category returns LITTMANN_PAGE_LABELS', async () => {
    const result = await lookupTestData({ category: 'littmann-urls' });
    expect(result.data.LITTMANN_PAGE_LABELS).toHaveProperty('Home');
  });

  test('summarise_results_json: path outside allowed roots rejected', async () => {
    const result = await summariseResultsJson({ path: 'playwright.config.js' });
    expect(result.code).toBe('PATH_OUTSIDE_SCOPE');
  });

  test('summarise_results_json: non-existent file returns FILE_NOT_FOUND', async () => {
    const result = await summariseResultsJson({ path: 'playwright-report/does-not-exist.json' });
    expect(result.code).toBe('FILE_NOT_FOUND');
  });

  test('summarise_results_json: null path returns INVALID_INPUT', async () => {
    const result = await summariseResultsJson({ path: null });
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('scan_pii_patterns: no text or path returns INVALID_INPUT', async () => {
    const result = await scanPiiPatterns({});
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('scan_pii_patterns: detects email address', async () => {
    const result = await scanPiiPatterns({ text: 'contact us at test@example.com' });
    expect(result.clean).toBe(false);
    expect(result.matches.length).toBeGreaterThan(0);
  });

  test('scan_pii_patterns: clean text returns clean=true', async () => {
    const result = await scanPiiPatterns({ text: 'navigate to the medical homepage' });
    expect(result.clean).toBe(true);
  });

  test('generate_feature_skeleton: path traversal rejected', async () => {
    const result = await generateFeatureSkeleton({ scenarioPath: '../../scenarios/evil.md' });
    expect(result.code).toBe('PATH_OUTSIDE_WORKSPACE');
  });

  test('generate_feature_skeleton: null scenarioPath returns INVALID_INPUT', async () => {
    const result = await generateFeatureSkeleton({ scenarioPath: null });
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('suggest_scenario_template: empty topic returns INVALID_INPUT', async () => {
    const result = await suggestScenarioTemplate({ topic: '' });
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('suggest_scenario_template: invalid env returns INVALID_INPUT', async () => {
    const result = await suggestScenarioTemplate({ topic: 'test something', env: 'prod' });
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('suggest_scenario_template: dev env returns auth tags in template', async () => {
    const result = await suggestScenarioTemplate({ topic: 'test on dev', env: 'dev' });
    expect(result.template).toContain('@requires-auth');
    expect(result.template).toContain('@uses-synthetic-data');
  });

  test('suggest_scenario_template: site param adds Site field to template', async () => {
    const result = await suggestScenarioTemplate({ topic: 'test littmann', site: 'littmann' });
    expect(result.template).toContain('**Site:** littmann');
  });

  test('check_securiti_consent: path traversal rejected', async () => {
    const result = await checkSecuritiConsent({ path: '../../../etc' });
    expect(result.code).toBe('PATH_OUTSIDE_WORKSPACE');
  });

  test('error objects honour the { error, code, advice, attempted } contract', async () => {
    const cases = [
      await lintScenario({ path: '../../etc/passwd' }),
      await lookupDivision({ key: 'does-not-exist' }),
      await lookupTestData({ category: 'secrets' }),
      await suggestScenarioTemplate({ topic: 'x', env: 'prod' }),
      await summariseResultsJson({ path: 'playwright.config.js' }),
    ];
    for (const result of cases) {
      expect(result).toHaveProperty('error');
      expect(result).toHaveProperty('code');
      expect(result).toHaveProperty('advice');
      expect(result).toHaveProperty('attempted');
    }
  });
});
