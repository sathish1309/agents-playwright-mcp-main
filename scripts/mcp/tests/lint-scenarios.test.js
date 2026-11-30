import { test, expect } from '@playwright/test';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';
import { lint } from '../../lint-scenarios.js';
import { workspaceRoot } from '../lib/path-guard.js';

const TMP_DIR = join(workspaceRoot, 'scenarios', '__lint_test__');

function writeTmpScenario(filename, content) {
  mkdirSync(TMP_DIR, { recursive: true });
  writeFileSync(join(TMP_DIR, filename), content);
}

function cleanTmp() {
  rmSync(TMP_DIR, { recursive: true, force: true });
}

test.describe('lint-scenarios — Feature Title heading enforcement', () => {

  test('a scenario file missing the "# <Feature Title>" heading reports an error', () => {
    writeTmpScenario('no-title.md', [
      '## Scenario: Missing title',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - The homepage is open',
      '**Actions:**',
      '  1. Do the thing',
      '**Expected Results:**',
      '  - It happened',
      '',
    ].join('\n'));

    try {
      const { errors } = lint({ dir: TMP_DIR });
      expect(errors.some((e) => e.includes('Feature Title'))).toBe(true);
    } finally {
      cleanTmp();
    }
  });

  test('a scenario file with the "# <Feature Title>" heading reports no heading error', () => {
    writeTmpScenario('with-title.md', [
      '# My Feature',
      '',
      '## Scenario: With title',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - The homepage is open',
      '**Actions:**',
      '  1. Do the thing',
      '**Expected Results:**',
      '  - It happened',
      '',
    ].join('\n'));

    try {
      const { errors } = lint({ dir: TMP_DIR });
      expect(errors.some((e) => e.includes('Feature Title'))).toBe(false);
    } finally {
      cleanTmp();
    }
  });
});

test.describe('lint-scenarios — hardcoded hostname detection', () => {

  test('a bare site hostname in Expected Results is flagged as an error', () => {
    writeTmpScenario('hostname-in-prose.md', [
      '# Hostname test',
      '',
      '## Scenario: Hostname in prose',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - The homepage is open',
      '**Actions:**',
      '  1. Do the thing',
      '**Expected Results:**',
      '  - The URL contains solventum.com in the path',
      '',
    ].join('\n'));

    try {
      const { errors } = lint({ dir: TMP_DIR });
      expect(errors.some((e) => e.includes('hardcoded hostname'))).toBe(true);
    } finally {
      cleanTmp();
    }
  });

  test('a "solventum.com" value in an Examples table data row is NOT flagged (regression guard)', () => {
    writeTmpScenario('hostname-in-examples.md', [
      '# Outline hostname test',
      '',
      '## Scenario: Hostname only in Examples',
      '',
      '**Tags:** @smoke',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - I am on the <site> site at the "Home" page',
      '**Actions:**',
      '  1. I click the "Search" button',
      '**Expected Results:**',
      '  - I should see "Results"',
      '',
      '**Examples:**',
      '  | site      | domain        |',
      '  |-----------|---------------|',
      '  | solventum | solventum.com |',
      '  | littmann  | littmann.com  |',
      '',
    ].join('\n'));

    try {
      const { errors } = lint({ dir: TMP_DIR });
      expect(errors.some((e) => e.includes('hardcoded hostname'))).toBe(false);
    } finally {
      cleanTmp();
    }
  });
});

test.describe('lint-scenarios — real scenarios/ tree', () => {

  test('the real scenarios/ directory lints with zero errors', () => {
    const { errors } = lint({ dir: 'scenarios' });
    expect(errors).toEqual([]);
  });
});

const PROBE_DIR = join(workspaceRoot, 'scenarios', '__lint_tag_probe__');

function lintProbe(content) {
  mkdirSync(PROBE_DIR, { recursive: true });
  writeFileSync(join(PROBE_DIR, 'probe.md'), content, 'utf-8');
  return lint({ dir: PROBE_DIR });
}

test.describe('lint-scenarios — tag whitelist', () => {

  test.afterEach(() => {
    rmSync(PROBE_DIR, { recursive: true, force: true });
  });

  test('an unknown tag is an error', () => {
    const content = [
      '# Probe feature',
      '',
      '## Scenario: Probe',
      '',
      '**Tags:** @smoke @bogus-tag',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - The homepage is open',
      '**Actions:**',
      '  1. Do the thing',
      '**Expected Results:**',
      '  - It happened',
      '',
    ].join('\n');
    const result = lintProbe(content);
    expect(result.errors.some((e) => e.includes('unknown tag "@bogus-tag"'))).toBe(true);
  });

  test('a known tag (including @data-discipline) has no tag-related error', () => {
    const content = [
      '# Probe feature',
      '',
      '## Scenario: Probe',
      '',
      '**Tags:** @smoke @data-discipline @uses-synthetic-data',
      '**Environment:** qa',
      '**Preconditions:**',
      '  - The homepage is open',
      '**Actions:**',
      '  1. Do the thing',
      '**Expected Results:**',
      '  - It happened',
      '',
    ].join('\n');
    const result = lintProbe(content);
    expect(result.errors.some((e) => e.includes('unknown tag'))).toBe(false);
  });

  test('a duplicate unknown tag produces only one error, not one per repetition', () => {
    const content = [
      '# Probe feature',
      '',
      '## Scenario: Probe',
      '',
      '**Tags:** @smoke @bogus-tag @bogus-tag',
      '**Environment:** prod-public',
      '**Preconditions:**',
      '  - The homepage is open',
      '**Actions:**',
      '  1. Do the thing',
      '**Expected Results:**',
      '  - It happened',
      '',
    ].join('\n');
    const result = lintProbe(content);
    const tagErrors = result.errors.filter((e) => e.includes('unknown tag "@bogus-tag"'));
    expect(tagErrors).toHaveLength(1);
  });
});
