import { test, expect } from '@playwright/test';
import { existsSync, symlinkSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { generateFeatureSkeleton } from '../tools/generate-feature-skeleton.js';
import { assertPathInScope, assertFileSize, workspaceRoot } from '../lib/path-guard.js';

const PR1_SCENARIO_REL = 'scenarios/__pr1_navigation__.md';
const PR1_SCENARIO_ABS = join(workspaceRoot, 'scenarios', '__pr1_navigation__.md');

function writePr1NavigationScenario() {
  writeFileSync(PR1_SCENARIO_ABS, [
    '# PR1 navigation',
    '',
    '## Scenario: Navigate to the Medical division from the homepage',
    '',
    '**Tags:** @smoke @navigation',
    '**Environment:** prod-public',
    '**Preconditions:**',
    '  - The Solventum homepage is accessible',
    '**Actions:**',
    '  1. Click the Medical link in the main navigation',
    '**Expected Results:**',
    '  - The Medical division landing page is displayed',
    '',
  ].join('\n'));
}

test.describe('PR1 hardening', () => {

  test('generate_feature_skeleton emits the playwright-bdd dialect', async () => {
    writePr1NavigationScenario();
    try {
      const result = await generateFeatureSkeleton({ scenarioPath: PR1_SCENARIO_REL });
      expect(result.error).toBeFalsy();
      expect(result.stepStubs).toContain("import { createBdd } from 'playwright-bdd';");
      expect(result.stepStubs).toContain('const { Given, When, Then } = createBdd();');
      expect(result.stepStubs).not.toContain('@cucumber/cucumber');
    } finally {
      rmSync(PR1_SCENARIO_ABS, { force: true });
    }
  });

  test('assertFileSize rejects files over the cap', () => {
    writePr1NavigationScenario();
    try {
      // Use a 1-byte cap so the temporary fixture trips the guard.
      expect(() => assertFileSize(PR1_SCENARIO_ABS, 1)).toThrow(/exceeds/);
      try {
        assertFileSize(PR1_SCENARIO_ABS, 1);
      } catch (err) {
        expect(err.code).toBe('FILE_TOO_LARGE');
      }
    } finally {
      rmSync(PR1_SCENARIO_ABS, { force: true });
    }
  });

  test('assertPathInScope rejects a symlink that escapes the allowed scope', () => {
    const link = join(workspaceRoot, 'scenarios', '__pr1_symlink_test__');
    let created = false;
    try {
      // Point an in-scope link at an out-of-scope target (the repo root itself).
      symlinkSync(workspaceRoot, link, 'junction');
      created = true;
    } catch {
      test.skip(true, 'Symlink creation not permitted in this environment');
      return;
    }
    try {
      expect(() => assertPathInScope('scenarios/__pr1_symlink_test__/playwright.config.js'))
        .toThrow(/symlink|scope/i);
    } finally {
      if (created && existsSync(link)) rmSync(link, { recursive: true, force: true });
    }
  });
});
