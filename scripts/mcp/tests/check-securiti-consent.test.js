import { test, expect } from '@playwright/test';
import { writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { checkSecuritiConsent } from '../tools/check-securiti-consent.js';
import { workspaceRoot } from '../lib/path-guard.js';

// A file at the workspace root (NOT under any ALLOWED_ROOTS entry) with a planted
// OneTrust reference. If the default (no-path) scan ever reaches this file, I13 has
// regressed.
const ROOT_PROBE = join(workspaceRoot, '__consent_probe_outside_roots__.js');

test.describe('check_securiti_consent - default scan is constrained to ALLOWED_ROOTS (I13)', () => {

  test.beforeAll(() => {
    writeFileSync(
      ROOT_PROBE,
      "// onetrust reference planted at workspace root, outside ALLOWED_ROOTS\n"
    );
  });

  test.afterAll(() => {
    rmSync(ROOT_PROBE, { force: true });
  });

  test(
    'a planted OneTrust reference at the workspace root is NOT found by the default (no-path) scan',
    async () => {
      const result = await checkSecuritiConsent({});
      expect(result.error).toBeFalsy();
      const hitFiles = result.onetrustReferences.map((r) => r.file);
      expect(hitFiles).not.toContain('__consent_probe_outside_roots__.js');
    }
  );

  test('default scan still returns an array shape and does not throw', async () => {
    const result = await checkSecuritiConsent({});
    expect(Array.isArray(result.onetrustReferences)).toBe(true);
    expect(Array.isArray(result.cleanSelectorFiles)).toBe(true);
  });

  test('an explicit path still works and is still scope-guarded', async () => {
    const result = await checkSecuritiConsent({ path: 'steps' });
    expect(result.error).toBeFalsy();
    expect(Array.isArray(result.onetrustReferences)).toBe(true);
  });
});
