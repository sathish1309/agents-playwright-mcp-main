import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { test, expect } from '@playwright/test';
import { workspaceRoot } from '../lib/path-guard.js';
import { diffScenariosVsFeatures } from '../tools/diff-scenarios-vs-features.js';

/**
 * Read a repository file as UTF-8 text.
 * @param {string} relativePath - File path relative to the workspace root.
 * @returns {string} File contents.
 */
function read(relativePath) {
  return readFileSync(join(workspaceRoot, relativePath), 'utf8');
}

test.describe('repo consistency checks', () => {
  test('tracked scenarios and features have no orphans', async () => {
    const result = await diffScenariosVsFeatures();
    expect(result.orphanScenarios).toEqual([]);
    expect(result.orphanFeatures).toEqual([]);
  });

  test('visual steps stabilize before every screenshot assertion', () => {
    const source = read('steps/visual/visual.steps.js');
    const screenshotCount = source.match(/toHaveScreenshot\(/g)?.length ?? 0;
    const thenStepBodies = [...source.matchAll(
      /Then\([\s\S]*?async \(\{[\s\S]*?\}\) => \{([\s\S]*?)\}\s*\);/g
    )].map((match) => match[1]);
    const stabilizedScreenshotSteps = thenStepBodies.filter((body) =>
      /await stabilizePage\(\);[\s\S]*toHaveScreenshot\(/.test(body)
    ).length;

    expect(screenshotCount).toBeGreaterThan(0);
    expect(stabilizedScreenshotSteps).toBe(screenshotCount);
  });

  test('the navigation example lives under docs instead of scenarios', () => {
    expect(existsSync(join(workspaceRoot, 'scenarios/ui/global/navigation.md'))).toBe(false);
    expect(existsSync(join(workspaceRoot, 'docs/scenario-examples/global-navigation.md'))).toBe(true);
  });

  test('active prompt guidance treats dev like qa and stage for data discipline', () => {
    const testerAgent = read('.github/agents/solventum-tester.agent.md');
    const reviewPrompt = read('.github/prompts/review-framework-pr.prompt.md');
    const planningPrompt = read('.github/prompts/planning-framework-change.prompt.md');
    const runbookPrompt = read('.github/prompts/implement-framework-change-with-runbook.prompt.md');

    expect(testerAgent).toContain('`dev`, `qa`, or `stage`');
    expect(reviewPrompt).toContain('`dev`, `qa`, and `stage`');
    expect(planningPrompt).toContain('(`prod-public`, `dev`, `qa`, `stage`)');
    expect(runbookPrompt).toContain('(`prod-public`, `dev`, `qa`, `stage`)');
  });

  test('visual tag and run guidance is internally consistent', () => {
    const visualRunner = read('scripts/run-multi-site-suite.js');
    const readme = read('README.md');
    const scenarioTemplate = read('.github/prompts/scenario-template.prompt.md');

    expect(visualRunner).toContain("visual: { projects: ['--project=visual', '--project=visual-mobile'], grep: '@visual-smoke' }");
    expect(readme).toContain('`npm run test:visual` | `bddgen` + `@visual-smoke` on visual / visual-mobile projects |');
    expect(readme).toContain('| `visual.yml` | develop/main + nightly | `@visual-smoke` on visual / visual-mobile projects |');
    expect(scenarioTemplate).toContain('| `@visual` | Desktop screenshot regression | — |');
    expect(scenarioTemplate).toContain('| `@visual-mobile` | Mobile screenshot regression | — |');
    expect(scenarioTemplate).toContain('| `@visual-smoke` | Visual subset run by CI and `npm run test:visual` | `npm run test:visual` |');
  });

});
