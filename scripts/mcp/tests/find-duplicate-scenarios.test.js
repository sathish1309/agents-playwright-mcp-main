import { test, expect } from '@playwright/test';
import { findDuplicateScenarios } from '../tools/find-duplicate-scenarios.js';

test.describe('find_duplicate_scenarios', () => {

  test('returns scanned count and a pairs array on the happy path', async () => {
    const result = await findDuplicateScenarios({ path: 'scenarios', threshold: 0.6 });
    expect(Array.isArray(result.pairs)).toBe(true);
    expect(result).toHaveProperty('scanned');
    expect(result.threshold).toBe(0.6);
  });

  test('defaults threshold to 0.8 when omitted', async () => {
    const result = await findDuplicateScenarios({});
    expect(result.threshold).toBe(0.8);
    expect(Array.isArray(result.pairs)).toBe(true);
  });

  test('out-of-range threshold returns INVALID_INPUT', async () => {
    const result = await findDuplicateScenarios({ threshold: 5 });
    expect(result.code).toBe('INVALID_INPUT');
    expect(result.advice).toContain('0.8');
  });

  test('zero threshold returns INVALID_INPUT', async () => {
    const result = await findDuplicateScenarios({ threshold: 0 });
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('path traversal rejected', async () => {
    const result = await findDuplicateScenarios({ path: '../../etc/passwd' });
    expect(result.code).toBe('PATH_OUTSIDE_WORKSPACE');
  });

  test('path outside allowed roots rejected', async () => {
    const result = await findDuplicateScenarios({ path: 'playwright.config.js' });
    expect(result.code).toBe('PATH_OUTSIDE_SCOPE');
  });

  test('reported pairs are sorted by descending similarity', async () => {
    const result = await findDuplicateScenarios({ path: 'scenarios', threshold: 0.1 });
    for (let i = 1; i < result.pairs.length; i++) {
      expect(result.pairs[i - 1].similarity).toBeGreaterThanOrEqual(result.pairs[i].similarity);
    }
  });
});
