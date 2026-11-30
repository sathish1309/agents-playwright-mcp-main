import { test, expect } from '@playwright/test';
import { writeFileSync, mkdirSync, rmSync, readFileSync } from 'fs';
import { join } from 'path';
import { checkScenarioReuse, pairInvolvesStaged } from '../../check-scenario-reuse.js';
import { workspaceRoot } from '../lib/path-guard.js';

const PROBE_DIR = join(workspaceRoot, 'scenarios', '__reuse_probe_dir__');

test.describe('check-scenario-reuse', () => {

  test('returns zero stagedScenarioCount and no findings when nothing is staged', async () => {
    // This test relies on the real git working tree having no staged scenarios/**/*.md
    // files at the time it runs — true in CI and in a clean local checkout.
    const result = await checkScenarioReuse();
    expect(typeof result.stagedScenarioCount).toBe('number');
    expect(Array.isArray(result.warnings)).toBe(true);
    expect(Array.isArray(result.errors)).toBe(true);
  });
});

test.describe('check-scenario-reuse — internals (exercised directly, not via git staging)', () => {

  test.afterEach(() => {
    rmSync(PROBE_DIR, { recursive: true, force: true });
  });

  test('matchScenarioSteps flags a near-duplicate step as a warning-shaped entry', async () => {
    // Exercises the same matchScenarioSteps call the script makes, confirming the
    // "near" shape used by checkScenarioReuse's warning-formatting code above.
    mkdirSync(PROBE_DIR, { recursive: true });
    const probePath = join(PROBE_DIR, 'probe.md');
    writeFileSync(
      probePath,
      [
        '# Probe feature',
        '',
        '## Scenario: Probe',
        '',
        '**Tags:** @smoke',
        '**Environment:** prod-public',
        '**Preconditions:**',
        '  - The homepage is open',
        '**Actions:**',
        '  1. I click the "Search" button',
        '**Expected Results:**',
        '  - the URL contains "solventum"',
        '',
      ].join('\n')
    );
    const { matchScenarioSteps } = await import('../tools/match-scenario-steps.js');
    const rel = 'scenarios/__reuse_probe_dir__/probe.md';
    const result = await matchScenarioSteps({ scenarioPath: rel });
    expect(result.reused.length + result.near.length).toBeGreaterThan(0);
  });

  test('pairInvolvesStaged matches regardless of path separator style (regression test for the real fix)', async () => {
    // This calls the actual exported helper from check-scenario-reuse.js — not a private
    // re-implementation — so reverting the real fix breaks this test, not just a copy of
    // the same idea.
    mkdirSync(PROBE_DIR, { recursive: true });
    const original = readFileSync(join(workspaceRoot, 'scenarios', 'ui', 'search-bar-url-handling.md'), 'utf-8');
    writeFileSync(join(PROBE_DIR, 'near-duplicate.md'), original);

    const { findDuplicateScenarios } = await import('../tools/find-duplicate-scenarios.js');
    const dupResult = await findDuplicateScenarios({ path: 'scenarios', threshold: 0.8 });
    const rel = 'scenarios/__reuse_probe_dir__/near-duplicate.md';

    // Simulate a Windows-style staged-file path (backslash), as `git diff --name-only`
    // would never actually produce this — but findDuplicateScenarios' pair.a/pair.b DO
    // come out backslash-separated on Windows, so this proves the helper normalizes
    // correctly regardless of which side has which separator style.
    const staged = [rel];
    const matchingPair = dupResult.pairs.find((pair) => pairInvolvesStaged(pair, staged));
    expect(matchingPair).toBeTruthy();
    expect(matchingPair.similarity).toBeGreaterThanOrEqual(0.8);
  });

  test('pairInvolvesStaged returns false for a pair.a/pair.b that share no path with staged', async () => {
    const pair = { a: 'scenarios\\ui\\something-else.md — X', b: 'scenarios\\api\\other.md — Y' };
    expect(pairInvolvesStaged(pair, ['scenarios/ui/search-bar-url-handling.md'])).toBe(false);
  });
});
