import { test, expect } from '@playwright/test';
import { loadStepCatalog } from '../lib/step-catalog.js';

test.describe('step-catalog', () => {
  test('discovers common UI steps from the live registry', () => {
    const { byNormalized } = loadStepCatalog();
    expect(byNormalized.has('i navigate to the {string} page')).toBe(true);
    expect(byNormalized.has('i am on the homepage')).toBe(true);
    expect(byNormalized.get('i navigate to the {string} page').file).toContain('steps/common');
  });

  test('discovers API steps added after the old hardcoded list', () => {
    const { byNormalized } = loadStepCatalog();
    expect(byNormalized.has('the response status should be {int}')).toBe(true);
    expect(byNormalized.has('the response body should contain {string}')).toBe(true);
    expect(byNormalized.get('the response status should be {int}').file).toContain('steps/api');
  });

  test('records keyword and forward-slash relative file paths', () => {
    const { steps } = loadStepCatalog();
    expect(steps.length).toBeGreaterThan(20);
    for (const s of steps) {
      expect(['Given', 'When', 'Then']).toContain(s.keyword);
      expect(s.file.startsWith('steps/')).toBe(true);
      expect(s.file).not.toContain('\\');
    }
  });
});
