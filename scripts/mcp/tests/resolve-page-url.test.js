import { test, expect } from '@playwright/test';
import { PAGE_LABELS, resolvePageUrl } from '../../../fixtures/test-data/urls.js';

test.describe('resolvePageUrl - lookup-based page navigation (I10)', () => {
  test('every label in PAGE_LABELS resolves to its own path', () => {
    for (const [label, path] of Object.entries(PAGE_LABELS)) {
      expect(resolvePageUrl(label)).toBe(path);
    }
  });

  test('an unknown label throws a clear error naming the fixture file to fix', () => {
    expect(() => resolvePageUrl('Not A Real Page')).toThrow(/Unknown page label "Not A Real Page"/);
    expect(() => resolvePageUrl('Not A Real Page')).toThrow(/fixtures\/test-data\/urls\.js/);
  });

  test(
    'a label matching an Object.prototype property name is not found (no prototype-pollution leak)',
    () => {
      for (const hostileLabel of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
        expect(() => resolvePageUrl(hostileLabel)).toThrow(/Unknown page label/);
      }
    }
  );
});
