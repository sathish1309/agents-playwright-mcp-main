import { test, expect } from '@playwright/test';
import { lookupDivision } from '../tools/lookup-division.js';
import { DIVISIONS } from '../../../fixtures/test-data/divisions.js';

test.describe('lookup_division - reads from fixtures/test-data/divisions.js (I12)', () => {

  test('every division in the fixture is resolvable by key with an identical shape', async () => {
    for (const fixtureDivision of DIVISIONS) {
      const result = await lookupDivision({ key: fixtureDivision.key });
      expect(result.division).toEqual(fixtureDivision);
    }
  });

  test('every division in the fixture is resolvable by navLabel (case-insensitive)', async () => {
    for (const fixtureDivision of DIVISIONS) {
      const result = await lookupDivision({ navLabel: fixtureDivision.navLabel.toUpperCase() });
      expect(result.division).toEqual(fixtureDivision);
    }
  });

  test('the "Available keys" advice lists exactly the fixture keys, in fixture order', async () => {
    const result = await lookupDivision({ key: 'does-not-exist' });
    expect(result.advice).toBe(`Available keys: ${DIVISIONS.map((d) => d.key).join(', ')}`);
  });

  test(
    'a key matching an Object.prototype property name returns the standard not-found error, ' +
      'not a prototype value',
    async () => {
      for (const hostileKey of [
        'constructor',
        'toString',
        'hasOwnProperty',
        '__proto__',
        'valueOf',
      ]) {
        const result = await lookupDivision({ key: hostileKey });
        expect(result.error).toBeTruthy();
        expect(result.code).toBe('INVALID_INPUT');
        expect(typeof result.division).toBe('undefined');
      }
    }
  );
});
