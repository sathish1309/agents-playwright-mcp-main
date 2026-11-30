import { test, expect } from '@playwright/test';
import { diagnoseTestFailure } from '../tools/diagnose-test-failure.js';

const FIXTURE = 'scripts/mcp/tests/fixtures/sample-failure-results.json';

test.describe('diagnose_test_failure', () => {

  test('with no filter, returns a categorized diagnosis for every failed scenario', async () => {
    const result = await diagnoseTestFailure({ path: FIXTURE });
    expect(result.error).toBeFalsy();
    expect(result.diagnoses.length).toBe(3);
    const categories = result.diagnoses.map((d) => d.category).sort();
    expect(categories).toEqual(['data-change', 'environment-issue', 'selector-change'].sort());
  });

  test('each diagnosis includes the full errorMessage, extracted locator detail, and a runbook pointer', async () => {
    const result = await diagnoseTestFailure({ path: FIXTURE });
    const selectorDiagnosis = result.diagnoses.find((d) => d.category === 'selector-change');
    expect(selectorDiagnosis.errorMessage.length).toBeGreaterThan(0);
    expect(selectorDiagnosis.locator).toBeTruthy();
    expect(selectorDiagnosis.runbook).toContain('docs/runbooks/smoke-failure-triage.md');
  });

  test('a selector-change diagnosis includes stepDefinitions and featureInvocations arrays', async () => {
    const result = await diagnoseTestFailure({ path: FIXTURE });
    const selectorDiagnosis = result.diagnoses.find((d) => d.category === 'selector-change');
    expect(Array.isArray(selectorDiagnosis.stepDefinitions)).toBe(true);
    expect(Array.isArray(selectorDiagnosis.featureInvocations)).toBe(true);
  });

  test('non-selector-change diagnoses have stepDefinitions/featureInvocations set to null (lookup not attempted)', async () => {
    const result = await diagnoseTestFailure({ path: FIXTURE });
    const others = result.diagnoses.filter((d) => d.category !== 'selector-change');
    expect(others.length).toBeGreaterThan(0);
    for (const d of others) {
      expect(d.stepDefinitions).toBeNull();
      expect(d.featureInvocations).toBeNull();
    }
  });

  test('scenario filter narrows to one matching title (case-insensitive substring)', async () => {
    const result = await diagnoseTestFailure({ path: FIXTURE, scenario: 'button that does not exist' });
    expect(result.diagnoses.length).toBe(1);
    expect(result.diagnoses[0].category).toBe('selector-change');
  });

  test('file filter narrows to one matching feature file (substring)', async () => {
    const result = await diagnoseTestFailure({ path: FIXTURE, file: 'environment.feature' });
    expect(result.diagnoses.length).toBe(1);
    expect(result.diagnoses[0].category).toBe('environment-issue');
  });

  test('no matches for a scenario filter returns an empty diagnoses array, not an error', async () => {
    const result = await diagnoseTestFailure({ path: FIXTURE, scenario: 'this scenario does not exist' });
    expect(result.error).toBeFalsy();
    expect(result.diagnoses).toEqual([]);
  });

  test('path outside allowed roots is rejected', async () => {
    const result = await diagnoseTestFailure({ path: 'playwright.config.js' });
    expect(result.error).toBeTruthy();
    expect(result.code).toBe('PATH_OUTSIDE_SCOPE');
  });

  test('non-existent file returns FILE_NOT_FOUND', async () => {
    const result = await diagnoseTestFailure({ path: 'playwright-report/does-not-exist.json' });
    expect(result.code).toBe('FILE_NOT_FOUND');
  });

  test('null path returns INVALID_INPUT', async () => {
    const result = await diagnoseTestFailure({ path: null });
    expect(result.code).toBe('INVALID_INPUT');
  });
});
