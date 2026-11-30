import { test, expect } from '@playwright/test';
import { writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { matchScenarioSteps } from '../tools/match-scenario-steps.js';
import { workspaceRoot } from '../lib/path-guard.js';

const REL = 'scenarios/__match_tmp__.md';
const ABS = join(workspaceRoot, 'scenarios', '__match_tmp__.md');

function writeScenario(actions, expected = ['Something happens']) {
  writeFileSync(ABS, [
    '## Scenario: Probe',
    '',
    '**Tags:** @smoke',
    '**Environment:** prod-public',
    '**Preconditions:**',
    '  - The homepage is open',
    '**Actions:**',
    ...actions.map((a, i) => `  ${i + 1}. ${a}`),
    '**Expected Results:**',
    ...expected.map((e) => `  - ${e}`),
    '',
  ].join('\n'));
}

test.describe('match_scenario_steps', () => {
  test.afterEach(() => rmSync(ABS, { force: true }));

  test('classifies an existing step as reused', async () => {
    // "I navigate to the {string} page" is a registered common step.
    writeScenario(['I navigate to the "Home" page']);
    const result = await matchScenarioSteps({ scenarioPath: REL });
    expect(result.error).toBeFalsy();
    const reusedLines = result.reused.map((r) => r.canonical);
    expect(reusedLines).toContain('I navigate to the {string} page');
    expect(
      result.reused.find((r) => r.canonical === 'I navigate to the {string} page').source
    ).toContain('steps/common');
  });

  test('flags a close variant as a near-match with a suggestion', async () => {
    writeScenario(['dummy'], ['the response status code should be 404']);
    const result = await matchScenarioSteps({ scenarioPath: REL, threshold: 0.5 });
    expect(result.error).toBeFalsy();
    const near = result.near.find((n) => /response status/.test(n.line));
    expect(near, 'expected a near-match for the reworded status line').toBeTruthy();
    expect(near.suggestion).toContain('the response status should be');
  });

  test('reports a genuinely novel line as a new step', async () => {
    writeScenario(['I frobnicate the widget cluster with great vigour']);
    const result = await matchScenarioSteps({ scenarioPath: REL, threshold: 0.6 });
    expect(result.error).toBeFalsy();
    expect(result.newSteps.some((n) => /frobnicate/.test(n.line))).toBe(true);
  });

  test('rejects a missing scenarioPath with INVALID_INPUT', async () => {
    const result = await matchScenarioSteps({});
    expect(result.code).toBe('INVALID_INPUT');
  });

  test('when new steps are found, advice recommends common/ reuse or a page object', async () => {
    writeScenario(['I frobnicate the widget cluster with great vigour']);
    const result = await matchScenarioSteps({ scenarioPath: REL, threshold: 0.6 });
    expect(result.error).toBeFalsy();
    expect(result.advice).toContain('steps/common');
    expect(result.advice).toContain('steps/pages');
    expect(result.advice).toContain('page object');
  });

  test('when no new steps are found, advice is null', async () => {
    const rel = 'scenarios/__match_tmp_reused__.md';
    const abs = join(workspaceRoot, 'scenarios', '__match_tmp_reused__.md');
    writeFileSync(abs, [
      '## Scenario: Reused-only probe',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - I am on the homepage',
      '**Actions:**',
      '  1. I click the "Search" button',
      '**Expected Results:**',
      '  - I should see "Results"',
      '',
    ].join('\n'));
    try {
      const result = await matchScenarioSteps({ scenarioPath: rel });
      expect(result.error).toBeFalsy();
      expect(result.summary.new).toBe(0);
      expect(result.advice).toBeNull();
    } finally {
      rmSync(abs, { force: true });
    }
  });
});
