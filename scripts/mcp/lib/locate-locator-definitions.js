/**
 * locate-locator-definitions.js — Pure, read-only lookups that locate WHERE a failing
 * locator is defined (the step file that constructs it) and WHERE it was invoked (the
 * generated feature file's Gherkin line), for diagnose_test_failure's selector-change
 * category. Never suggests, invents, or applies a replacement locator — every result
 * quotes text that already exists on disk.
 *
 * Why two separate lookups: this repository's common step definitions parameterize the
 * accessible name (e.g. getByRole('button', { name }) with `name` supplied at runtime
 * by the Gherkin step text), so the full locator string Playwright reports in a failure
 * (e.g. getByRole('button', { name: 'Add to Cart' })) never appears literally in any
 * step file. The role itself ('button') IS always a literal in this codebase's
 * convention, so searching for it narrows usefully. The accessible name literal
 * instead lives in the generated feature file's Gherkin text, not the step definition.
 */

import { readFileSync, statSync } from 'fs';
import { relative, extname } from 'path';
import { workspaceRoot, MAX_FILE_SIZE } from './path-guard.js';
import { walkFiles } from './walk-files.js';

const ROLE_RE = /getByRole\('([^']+)'/;
const NAME_RE = /name:\s*'([^']*)'/;
const OTHER_METHOD_RE = /getBy(Label|Text|Placeholder|Title|TestId)\('([^']*)'/;

/**
 * Parse a Playwright locator string (as extracted by extractLocatorDetails) into the
 * pieces needed for locateStepDefinitions/locateFeatureInvocations below.
 * @param {string|null} locator e.g. "getByRole('button', { name: 'Add to Cart' })"
 * @returns {{ method: string|null, role: string|null, accessibleName: string|null }}
 */
export function parseLocatorForSearch(locator) {
  if (!locator) return { method: null, role: null, accessibleName: null };
  const roleMatch = ROLE_RE.exec(locator);
  if (roleMatch) {
    const nameMatch = NAME_RE.exec(locator);
    return {
      method: 'getByRole',
      role: roleMatch[1],
      accessibleName: nameMatch ? nameMatch[1] : null,
    };
  }
  const otherMatch = OTHER_METHOD_RE.exec(locator);
  if (otherMatch) {
    return { method: `getBy${otherMatch[1]}`, role: null, accessibleName: otherMatch[2] || null };
  }
  return { method: null, role: null, accessibleName: null };
}

/**
 * Walk `root`, collecting lines that contain `needle` verbatim, for files passing
 * `extFilter`. Oversized or unreadable files are skipped rather than aborting the scan
 * (mirrors check-securiti-consent.js's existing scan pattern).
 * @param {string} root Absolute directory to walk.
 * @param {string} needle Literal substring to search for.
 * @param {(fullPath: string) => boolean} extFilter File-extension predicate.
 * @returns {Array<{ file: string, line: number, text: string }>}
 */
function findLinesContaining(root, needle, extFilter) {
  const matches = [];
  for (const file of walkFiles(root, extFilter)) {
    let size;
    try {
      size = statSync(file).size;
    } catch {
      continue; // race-deleted between walk and stat
    }
    if (size > MAX_FILE_SIZE) continue;
    let lines;
    try {
      lines = readFileSync(file, 'utf-8').split('\n');
    } catch {
      continue; // unreadable file
    }
    lines.forEach((line, i) => {
      if (line.includes(needle)) {
        matches.push({
          file: relative(workspaceRoot, file).replace(/\\/g, '/'),
          line: i + 1,
          text: line.trim().slice(0, 200),
        });
      }
    });
  }
  return matches;
}

/**
 * Locate the step file(s) under steps/**\/*.js that construct this class of locator.
 * Role-based locators (getByRole) search for the literal role string, which is always
 * a literal (never parameterized) in this codebase's convention. Other locator methods
 * (getByLabel, getByText, etc.) search for the bare method name, since their argument
 * is parameterized here.
 * @param {{ method: string|null, role: string|null }} parsed From parseLocatorForSearch.
 * @returns {Array<{ file: string, line: number, text: string }>}
 */
export function locateStepDefinitions({ method, role } = {}) {
  if (!method) return [];
  const needle = role ? `${method}('${role}'` : `${method}(`;
  return findLinesContaining(`${workspaceRoot}/steps`, needle, (f) => extname(f) === '.js');
}

/**
 * Locate the generated feature file line(s) that invoke this locator's accessible name
 * literally. Only meaningful when the failure's locator includes a literal accessible
 * name; returns [] when there is none, or when no match is found on disk.
 * @param {string|null} accessibleName From parseLocatorForSearch.
 * @returns {Array<{ file: string, line: number, text: string }>}
 */
export function locateFeatureInvocations(accessibleName) {
  if (!accessibleName) return [];
  return findLinesContaining(
    `${workspaceRoot}/features`,
    accessibleName,
    (f) => extname(f) === '.feature'
  );
}
