import { test, expect } from '@playwright/test';
import { parameterise, normalise } from '../lib/step-expression.js';

test.describe('step-expression — parameterise() Scenario Outline placeholders', () => {

  test('quoted literals still become {string} (unchanged behavior)', () => {
    const { pattern, argNames } = parameterise('I enter "N95 mask" into the search box');
    expect(pattern).toBe('I enter {string} into the search box');
    expect(argNames).toEqual(['arg1']);
  });

  test('a bare <name> Scenario Outline placeholder becomes {name}', () => {
    const { pattern, argNames } = parameterise('I am on the <site> site');
    expect(pattern).toBe('I am on the {site} site');
    expect(argNames).toEqual(['arg1']);
  });

  test('a <name> placeholder inside quotes is absorbed into {string}, not double-counted', () => {
    const { pattern, argNames } = parameterise('the URL should contain "<domain>"');
    expect(pattern).toBe('the URL should contain {string}');
    expect(argNames).toEqual(['arg1']);
  });

  test('a bare <site> placeholder lines up with the registered {site} navigation step', () => {
    const { pattern } = parameterise('I am on the <site> site at the "Home" page');
    expect(normalise(pattern)).toBe(normalise('I am on the {site} site at the {string} page'));
  });

  test('multiple placeholders on one line are all converted, left to right', () => {
    const { pattern, argNames } = parameterise('the <field> field should show "<value>"');
    expect(pattern).toBe('the {field} field should show {string}');
    expect(argNames).toEqual(['arg1', 'arg2']);
  });
});
