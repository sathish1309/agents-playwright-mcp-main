import { test, expect } from '@playwright/test';
import {
  getMaskSelectors,
  ALWAYS_MASK_SELECTORS,
  SENSITIVE_MASK_SELECTORS,
} from '../../../fixtures/pii-mask-selectors.js';

test.describe('pii-mask-selectors (I1 — prod-public masking gap)', () => {
  test('getMaskSelectors always includes every always-mask and sensitive-field selector', () => {
    const selectors = getMaskSelectors();
    for (const s of ALWAYS_MASK_SELECTORS) expect(selectors).toContain(s);
    for (const s of SENSITIVE_MASK_SELECTORS) expect(selectors).toContain(s);
  });

  test(
    'sensitive selectors cover password, email, and personal/private/data-sensitive fields',
    () => {
      expect(SENSITIVE_MASK_SELECTORS).toContain('input[type="password"]');
      expect(SENSITIVE_MASK_SELECTORS).toContain('input[name*="email"]');
      expect(SENSITIVE_MASK_SELECTORS).toContain('[data-sensitive="true"]');
    }
  );

  test('getMaskSelectors takes no environment argument — masking is unconditional', () => {
    // Regression guard for I1: previously the equivalent of SENSITIVE_MASK_SELECTORS
    // was skipped whenever process.env.TEST_ENV === 'prod-public'. getMaskSelectors
    // must return the identical list regardless of TEST_ENV.
    const originalEnv = process.env.TEST_ENV;
    try {
      process.env.TEST_ENV = 'qa';
      const onQa = getMaskSelectors();
      process.env.TEST_ENV = 'prod-public';
      const onProdPublic = getMaskSelectors();
      expect(onProdPublic).toEqual(onQa);
    } finally {
      process.env.TEST_ENV = originalEnv;
    }
  });
});
