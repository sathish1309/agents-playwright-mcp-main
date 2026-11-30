import { test, expect } from '@playwright/test';
import { parseScenarios, parseFeatureTitle } from '../lib/scenario-parser.js';

const BASE = [
  '## Scenario: Probe scenario',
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
].join('\n');

test.describe('parseScenarios — Examples table (Scenario Outline)', () => {

  test('a scenario with no **Examples:** section is not an outline', () => {
    const [scenario] = parseScenarios(BASE);
    expect(scenario.isOutline).toBe(false);
    expect(scenario.examplesHeaders).toEqual([]);
    expect(scenario.examplesRows).toEqual([]);
  });

  test('a well-formed single-column table is parsed into headers + rows', () => {
    const content = `${BASE}\n**Examples:**\n  | site      |\n  |-----------|\n  | techno |\n  | littmann  |\n`;
    const [scenario] = parseScenarios(content);
    expect(scenario.isOutline).toBe(true);
    expect(scenario.examplesHeaders).toEqual(['site']);
    expect(scenario.examplesRows).toEqual([['techno'], ['littmann']]);
  });

  test('a multi-column table is parsed with rows in column order', () => {
    const content =
      `${BASE}\n**Examples:**\n` +
      '  | site      | domain        |\n' +
      '  |-----------|---------------|\n' +
      '  | techno | demowebshop.tricentis.com |\n' +
      '  | littmann  | littmann.com  |\n';
    const [scenario] = parseScenarios(content);
    expect(scenario.examplesHeaders).toEqual(['site', 'domain']);
    expect(scenario.examplesRows).toEqual([
      ['techno', 'demowebshop.tricentis.com'],
      ['littmann', 'littmann.com'],
    ]);
  });

  test('a table with no separator row (header + data only) still parses correctly', () => {
    const content = `${BASE}\n**Examples:**\n  | site      |\n  | techno |\n`;
    const [scenario] = parseScenarios(content);
    expect(scenario.examplesHeaders).toEqual(['site']);
    expect(scenario.examplesRows).toEqual([['techno']]);
  });

  test('a header-only table (no data rows) yields an empty rows array, not a crash', () => {
    const content = `${BASE}\n**Examples:**\n  | site |\n  |------|\n`;
    const [scenario] = parseScenarios(content);
    expect(scenario.isOutline).toBe(true);
    expect(scenario.examplesHeaders).toEqual(['site']);
    expect(scenario.examplesRows).toEqual([]);
  });
});

test.describe('parseFeatureTitle — "# <Feature Title>" heading', () => {

  test('extracts the heading text before the first "## Scenario:" block', () => {
    const content = '# Akeneo PIM API\n\nSome description text.\n\n## Scenario: Probe\n';
    expect(parseFeatureTitle(content)).toBe('Akeneo PIM API');
  });

  test('returns an empty string when no heading is present', () => {
    expect(parseFeatureTitle('## Scenario: Probe\n')).toBe('');
  });

  test('ignores a "# heading" that appears after the first "## Scenario:" block', () => {
    const content = '## Scenario: Probe\n\n# Not the feature title\n';
    expect(parseFeatureTitle(content)).toBe('');
  });

  test('tolerates blank lines between the heading and the first scenario block', () => {
    const content = '# Search bar URL handling\n\n\n\n## Scenario: Probe\n';
    expect(parseFeatureTitle(content)).toBe('Search bar URL handling');
  });
});
