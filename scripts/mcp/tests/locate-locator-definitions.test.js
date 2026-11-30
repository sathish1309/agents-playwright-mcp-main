import { test, expect } from '@playwright/test';
import {
  parseLocatorForSearch, locateStepDefinitions, locateFeatureInvocations,
} from '../lib/locate-locator-definitions.js';

test.describe('parseLocatorForSearch', () => {

  test('a getByRole locator with a name extracts method, role, and accessibleName', () => {
    const parsed = parseLocatorForSearch("getByRole('button', { name: 'Add to Cart' })");
    expect(parsed).toEqual({ method: 'getByRole', role: 'button', accessibleName: 'Add to Cart' });
  });

  test('a bare getByRole locator with no name has accessibleName: null', () => {
    const parsed = parseLocatorForSearch("getByRole('contentinfo')");
    expect(parsed).toEqual({ method: 'getByRole', role: 'contentinfo', accessibleName: null });
  });

  test('a getByLabel locator extracts method and accessibleName, role: null', () => {
    const parsed = parseLocatorForSearch("getByLabel('Email')");
    expect(parsed).toEqual({ method: 'getByLabel', role: null, accessibleName: 'Email' });
  });

  test('a null locator returns all-null fields', () => {
    expect(parseLocatorForSearch(null)).toEqual({ method: null, role: null, accessibleName: null });
  });

  test('an unrecognized locator string returns all-null fields', () => {
    expect(parseLocatorForSearch('locator("#some-css-id")')).toEqual({
      method: null, role: null, accessibleName: null,
    });
  });
});

test.describe('locateStepDefinitions — against real, committed step files', () => {

  // Substituted for this repository's own step files: steps/common/interactions.steps.js
  // ("getByRole('button', { name }).click()") and steps/common/assertions.steps.js
  // ("getByRole('button', { name })).toBeVisible()") both use a parameterized name.
  test('a role with a parameterized name (button) finds the step file(s) that construct it', () => {
    const matches = locateStepDefinitions({ method: 'getByRole', role: 'button' });
    expect(matches.length).toBeGreaterThan(0);
    for (const m of matches) {
      expect(m.text).toContain("getByRole('button'");
      expect(typeof m.line).toBe('number');
    }
  });

  // Substituted for this repository's own fully-static role: steps/visual/visual.steps.js
  // uses getByRole('contentinfo') with no { name } parameter (a landmark role).
  test('a fully-static role finds its occurrence(s)', () => {
    const matches = locateStepDefinitions({ method: 'getByRole', role: 'contentinfo' });
    expect(matches.length).toBeGreaterThan(0);
  });

  test('an unmatched role returns an empty array, not an error', () => {
    expect(locateStepDefinitions({ method: 'getByRole', role: 'this-role-does-not-exist' })).toEqual([]);
  });

  test('a null method returns an empty array', () => {
    expect(locateStepDefinitions({ method: null, role: null })).toEqual([]);
  });
});

test.describe('locateFeatureInvocations — against real, committed feature files', () => {

  // Substituted for this repository's own accessible-name literal: the "Submit" button
  // name appears in features/ui/search-bar-url-handling.feature's Gherkin text.
  test('a literal accessible name finds its Gherkin invocation line', () => {
    const matches = locateFeatureInvocations('Submit');
    expect(matches.length).toBeGreaterThan(0);
  });

  test('a null accessible name returns an empty array', () => {
    expect(locateFeatureInvocations(null)).toEqual([]);
  });

  test('an accessible name with no match returns an empty array, not an error', () => {
    expect(locateFeatureInvocations('this-accessible-name-does-not-exist-anywhere')).toEqual([]);
  });
});
