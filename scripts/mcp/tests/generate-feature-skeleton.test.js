import { test, expect } from '@playwright/test';
import { writeFileSync, rmSync, mkdirSync } from 'fs';
import { join } from 'path';
import { generateFeatureSkeleton } from '../tools/generate-feature-skeleton.js';
import { workspaceRoot } from '../lib/path-guard.js';

const UI_SCENARIO_REL = 'scenarios/ui/global/__gfs_navigation__.md';
const UI_SCENARIO_ABS = join(workspaceRoot, 'scenarios', 'ui', 'global', '__gfs_navigation__.md');
const UI_SCENARIO_DIR = join(workspaceRoot, 'scenarios', 'ui', 'global');

/**
 * Create a temporary UI scenario fixture for generate_feature_skeleton tests.
 * @returns {void}
 */
function writeUiNavigationScenario() {
  mkdirSync(join(workspaceRoot, 'scenarios', 'ui', 'global'), { recursive: true });
  writeFileSync(UI_SCENARIO_ABS, [
    '# UI navigation',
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

test.describe('generate_feature_skeleton - parameterisation & reuse', () => {

  test('recognised division names become the {division} parameter', async () => {
    writeUiNavigationScenario();

    try {
      const result = await generateFeatureSkeleton({
        scenarioPath: UI_SCENARIO_REL,
      });
      expect(result.error).toBeFalsy();
      expect(result.stepStubs).toContain('{division}');
      // The bare division name must not survive as a literal in a step pattern.
      expect(result.stepStubs).not.toContain('Click the Medical link');
      // Header advertises the parameter-type dependency.
      expect(result.stepStubs).toContain('parameter-types.steps.js');
    } finally {
      rmSync(UI_SCENARIO_DIR, { recursive: true, force: true });
    }
  });

  test('quoted values collapse to one {string} stub; known steps are reused', async () => {
    const rel = 'scenarios/__gfs_tmp__.md';
    const abs = join(workspaceRoot, 'scenarios', '__gfs_tmp__.md');
    writeFileSync(abs, [
      '# Search examples',
      '',
      '## Scenario: Search examples',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - The homepage is open',
      '**Actions:**',
      '  1. Enter "N95 mask" into the search box',
      '  2. Enter "respirator" into the search box',
      '  3. I navigate to the "Home" page',
      '**Expected Results:**',
      '  - Results are shown',
      '',
    ].join('\n'));

    try {
      const result = await generateFeatureSkeleton({ scenarioPath: rel });
      expect(result.error).toBeFalsy();

      // Both Enter actions differ only by the quoted value -> one shared stub.
      expect(result.stepStubs).toContain(
        'When("Enter {string} into the search box", async ({ page }, arg1) => {'
      );
      const enterStubs = result.stepStubs.match(/Enter \{string\} into the search box/g) ?? [];
      expect(enterStubs).toHaveLength(1);
      // The literal value must not leak into a step pattern.
      expect(result.stepStubs).not.toContain('N95 mask');

      // "I navigate to the {string} page" already exists in steps/common -> reused, not stubbed.
      expect(result.stepStubs).toContain('Reused from steps/common');
      expect(result.stepStubs).not.toContain('When("I navigate to the {string} page", async');

      // Real stubs: Given(precondition) + When(Enter) + Then(Results) = 3 TODOs.
      const todos = result.stepStubs.match(/TODO: implement/g) ?? [];
      expect(todos).toHaveLength(3);
    } finally {
      rmSync(abs, { force: true });
    }
  });
});

test.describe('generate_feature_skeleton - fixture chain headers', () => {
  test(
    'an @api-tagged scenario file emits the API chain header and routes to steps/api/',
    async () => {
    // scenarios/api/mulesoft-algolia-asset-exclusion-without-pim.md - every scenario carries @api.
    const result = await generateFeatureSkeleton({ scenarioPath: 'scenarios/api/mulesoft-algolia-asset-exclusion-without-pim.md' });
    expect(result.error).toBeFalsy();
    expect(result.stepStubs.startsWith('/**\n * API step definitions')).toBe(true);
    expect(result.stepStubs).toContain("import { Given, When, Then } from './fixtures.js';");
    expect(result.stepStubs).not.toContain("from 'playwright-bdd'");
    expect(result.stepStubs).toContain('{ request, apiState }');
    expect(result.stepStubs).not.toContain('{ page }');
    expect(result.suggestedStepsPath).toBe('steps/api/mulesoft-algolia-asset-exclusion-without-pim.steps.js');
    }
  );

  test('a non-API scenario file emits the UI chain header and routes to steps/pages/', async () => {
    writeUiNavigationScenario();

    try {
      const result = await generateFeatureSkeleton({
        scenarioPath: UI_SCENARIO_REL,
      });
      expect(result.error).toBeFalsy();
      expect(result.stepStubs.startsWith('/**\n * UI step definitions')).toBe(true);
      expect(result.stepStubs).toContain('const { Given, When, Then } = createBdd();');
      expect(result.suggestedStepsPath).toBe('steps/pages/__gfs_navigation__.steps.js');
    } finally {
      rmSync(UI_SCENARIO_DIR, { recursive: true, force: true });
    }
  });
});

test.describe('generate_feature_skeleton — Scenario Outline / Examples', () => {

  test('a scenario with an Examples table emits Scenario Outline + a Gherkin Examples table', async () => {
    const rel = 'scenarios/ui/__gfs_outline__.md';
    const abs = join(workspaceRoot, 'scenarios', 'ui', '__gfs_outline__.md');
    mkdirSync(join(workspaceRoot, 'scenarios', 'ui'), { recursive: true });
    writeFileSync(abs, [
      '# Search bar URL handling',
      '',
      '## Scenario: Search bar treats a full URL as plain text',
      '',
      '**Tags:** @smoke @search',
      '**Environment:** stage',
      '**Preconditions:**',
      '  - I am on the <site> site at the "Home" page',
      '**Actions:**',
      '  1. I click the "Search" button',
      '**Expected Results:**',
      '  - I should see "No results found"',
      '',
      '**Examples:**',
      '  | site      |',
      '  |-----------|',
      '  | solventum |',
      '  | littmann  |',
      '',
    ].join('\n'));

    try {
      const result = await generateFeatureSkeleton({ scenarioPath: rel });
      expect(result.error).toBeFalsy();
      expect(result.featureContent).toContain(
        'Scenario Outline: Search bar treats a full URL as plain text'
      );
      expect(result.featureContent).not.toContain('  Scenario: Search bar');
      expect(result.featureContent).toContain('Examples:');
      // The raw draft does not pad/align columns (that's a manual, hand-cleaning step —
      // see features/api/*.feature for the convention of hand-aligning before commit).
      expect(result.featureContent).toContain('| site |');
      expect(result.featureContent).toContain('| solventum |');
      expect(result.featureContent).toContain('| littmann |');
      // <site> lines up with the registered {site} step (Task 2) -> reused, not stubbed.
      expect(result.stepStubs).toContain('Reused from steps/common');
    } finally {
      rmSync(abs, { force: true });
    }
  });

  test('a scenario with no Examples table still emits a plain Scenario (unchanged behavior)', async () => {
    const result = await generateFeatureSkeleton({ scenarioPath: 'scenarios/api/mulesoft-algolia-asset-exclusion-without-pim.md' });
    expect(result.error).toBeFalsy();
    expect(result.featureContent).not.toContain('Scenario Outline');
    expect(result.featureContent).toContain('Scenario:');
  });
});

test.describe('generate_feature_skeleton — page-object scaffolding (POM alignment)', () => {

  test('a new app-specific UI step under scenarios/ui/ delegates to a generated page object', async () => {
    const rel = 'scenarios/ui/__gfs_page_object__.md';
    const abs = join(workspaceRoot, 'scenarios', 'ui', '__gfs_page_object__.md');
    mkdirSync(join(workspaceRoot, 'scenarios', 'ui'), { recursive: true });
    writeFileSync(abs, [
      '# New page object stub',
      '',
      '## Scenario: New page object stub test fixture',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - I am on the homepage',
      '**Actions:**',
      '  1. I trigger the quantum probe against the search bar',
      '**Expected Results:**',
      '  - I should see "Results"',
      '',
    ].join('\n'));

    try {
      const result = await generateFeatureSkeleton({ scenarioPath: rel });
      expect(result.error).toBeFalsy();
      expect(result.suggestedPageObjectPath).toBe('steps/pages/GfsPageObjectPage.page.js');
      expect(result.stepStubs).toContain(
        "import { GfsPageObjectPage } from './GfsPageObjectPage.page.js';"
      );
      expect(result.stepStubs).toContain(
        'await new GfsPageObjectPage(page).iTriggerTheQuantumProbeAgainstTheSearchBar();'
      );
      expect(result.stepStubs).not.toContain('// TODO: implement\n');
      expect(result.pageObjectStubs).toContain('export class GfsPageObjectPage {');
      expect(result.pageObjectStubs).toContain(
        'async iTriggerTheQuantumProbeAgainstTheSearchBar() {'
      );
      expect(result.pageObjectStubs).toContain(
        '// TODO: implement using app-specific selectors here'
      );
    } finally {
      rmSync(abs, { force: true });
    }
  });

  test('a scenario whose steps are all reused emits no page object', async () => {
    const rel = 'scenarios/ui/__gfs_page_object_reused__.md';
    const abs = join(workspaceRoot, 'scenarios', 'ui', '__gfs_page_object_reused__.md');
    mkdirSync(join(workspaceRoot, 'scenarios', 'ui'), { recursive: true });
    writeFileSync(abs, [
      '# Reused-only page object',
      '',
      '## Scenario: Reused-only page object test fixture',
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
      const result = await generateFeatureSkeleton({ scenarioPath: rel });
      expect(result.error).toBeFalsy();
      expect(result.pageObjectStubs).toBe('');
      expect(result.suggestedPageObjectPath).toBeNull();
      expect(result.stepStubs).not.toContain('.page.js');
    } finally {
      rmSync(abs, { force: true });
    }
  });

  test('a step pattern with no remaining words after stripping falls back to performAction', async () => {
    const rel = 'scenarios/ui/__gfs_fallback__.md';
    const abs = join(workspaceRoot, 'scenarios', 'ui', '__gfs_fallback__.md');
    mkdirSync(join(workspaceRoot, 'scenarios', 'ui'), { recursive: true });
    writeFileSync(abs, [
      '# Fallback method name',
      '',
      '## Scenario: Fallback method name test fixture',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - I am on the homepage',
      '**Actions:**',
      '  1. "quantum leap"',
      '**Expected Results:**',
      '  - I should see "Results"',
      '',
    ].join('\n'));

    try {
      const result = await generateFeatureSkeleton({ scenarioPath: rel });
      expect(result.error).toBeFalsy();
      expect(result.pageObjectStubs).toContain('async performAction(arg1) {');
      expect(result.stepStubs).toContain(
        'await new GfsFallbackPage(page).performAction(arg1);'
      );
    } finally {
      rmSync(abs, { force: true });
    }
  });

  test('two new steps that reduce to the same method-name base get a numeric-suffix collision', async () => {
    const rel = 'scenarios/ui/__gfs_collision__.md';
    const abs = join(workspaceRoot, 'scenarios', 'ui', '__gfs_collision__.md');
    mkdirSync(join(workspaceRoot, 'scenarios', 'ui'), { recursive: true });
    writeFileSync(abs, [
      '# Method name collision',
      '',
      '## Scenario: Method name collision test fixture',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - I am on the homepage',
      '**Actions:**',
      '  1. I press the giant button',
      '  2. I press the giant button "right now"',
      '**Expected Results:**',
      '  - I should see "Results"',
      '',
    ].join('\n'));

    try {
      const result = await generateFeatureSkeleton({ scenarioPath: rel });
      expect(result.error).toBeFalsy();
      expect(result.pageObjectStubs).toContain('async iPressTheGiantButton() {');
      expect(result.pageObjectStubs).toContain('async iPressTheGiantButton2(arg1) {');
      expect(result.stepStubs).toContain(
        'await new GfsCollisionPage(page).iPressTheGiantButton();'
      );
      expect(result.stepStubs).toContain(
        'await new GfsCollisionPage(page).iPressTheGiantButton2(arg1);'
      );
    } finally {
      rmSync(abs, { force: true });
    }
  });
});

test.describe('generate_feature_skeleton — Feature title', () => {

  test('the "# <Feature Title>" heading becomes the Feature: line, not a generic placeholder', async () => {
    const rel = 'scenarios/ui/__gfs_title__.md';
    const abs = join(workspaceRoot, 'scenarios', 'ui', '__gfs_title__.md');
    mkdirSync(join(workspaceRoot, 'scenarios', 'ui'), { recursive: true });
    writeFileSync(abs, [
      '# My Feature Title',
      '',
      '## Scenario: Title test fixture',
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
      const result = await generateFeatureSkeleton({ scenarioPath: rel });
      expect(result.error).toBeFalsy();
      expect(result.featureContent).toContain('Feature: My Feature Title');
      expect(result.featureContent).not.toContain('Generated from scenario file');
    } finally {
      rmSync(abs, { force: true });
    }
  });

  test('a scenario file with no "# <Feature Title>" heading returns a clear error', async () => {
    const rel = 'scenarios/ui/__gfs_no_title__.md';
    const abs = join(workspaceRoot, 'scenarios', 'ui', '__gfs_no_title__.md');
    mkdirSync(join(workspaceRoot, 'scenarios', 'ui'), { recursive: true });
    writeFileSync(abs, [
      '## Scenario: No title test fixture',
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
      const result = await generateFeatureSkeleton({ scenarioPath: rel });
      expect(result.error).toBeTruthy();
      expect(result.error).toContain('Feature Title');
    } finally {
      rmSync(abs, { force: true });
    }
  });
});

test.describe('generate_feature_skeleton — Given/When/Then collapse to And', () => {

  test('the first line of each group keeps its keyword; subsequent lines become And', async () => {
    const rel = 'scenarios/ui/__gfs_and_collapse__.md';
    const abs = join(workspaceRoot, 'scenarios', 'ui', '__gfs_and_collapse__.md');
    mkdirSync(join(workspaceRoot, 'scenarios', 'ui'), { recursive: true });
    writeFileSync(abs, [
      '# And-collapse test',
      '',
      '## Scenario: And-collapse fixture',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - The first precondition',
      '  - The second precondition',
      '**Actions:**',
      '  1. Perform the first action',
      '  2. Perform the second action',
      '**Expected Results:**',
      '  - The first result',
      '  - The second result',
      '',
    ].join('\n'));

    try {
      const result = await generateFeatureSkeleton({ scenarioPath: rel });
      expect(result.error).toBeFalsy();
      const lines = result.featureContent.split('\n').map((l) => l.trim());
      expect(lines.filter((l) => l.startsWith('Given '))).toHaveLength(1);
      expect(lines.filter((l) => l.startsWith('When '))).toHaveLength(1);
      expect(lines.filter((l) => l.startsWith('Then '))).toHaveLength(1);
      expect(lines.filter((l) => l.startsWith('And '))).toHaveLength(3);
    } finally {
      rmSync(abs, { force: true });
    }
  });
});
