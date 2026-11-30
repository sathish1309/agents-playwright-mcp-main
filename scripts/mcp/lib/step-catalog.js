/**
 * step-catalog.js - Build a live catalog of registered step definitions by scanning
 * steps/**\/*.steps.js for Given/When/Then patterns. This is the single source of truth
 * for "which steps already exist", replacing any hardcoded list so reuse detection stays
 * accurate as the step library grows (common, pages, api, ...).
 */

import { readFileSync } from 'fs';
import { join, relative } from 'path';
import { workspaceRoot } from './path-guard.js';
import { normalise } from './step-expression.js';
import { walkFiles } from './walk-files.js';

// Matches Given('...'), When("..."), Then(`...`) - capturing keyword and the pattern
// string, tolerating escaped chars inside the string literal.
const STEP_RE = /\b(Given|When|Then)\s*\(\s*(['"`])((?:\\.|(?!\2)[\s\S])*?)\2/g;

/**
 * Scan step files and return the registered-step catalog.
 * @param {{ stepsDir?: string }} [options]
 * @returns {{ steps: Array<{keyword:string, pattern:string, normalized:string, file:string}>,
 *             byNormalized: Map<string, {keyword:string, pattern:string, normalized:string, file:string}> }}
 */
export function loadStepCatalog({ stepsDir = 'steps' } = {}) {
  const root = join(workspaceRoot, stepsDir);
  const steps = [];
  const byNormalized = new Map();

  for (const file of walkFiles(root, (f) => f.endsWith('.steps.js'))) {
    const rel = relative(workspaceRoot, file).split('\\').join('/');
    const content = readFileSync(file, 'utf-8');
    STEP_RE.lastIndex = 0;
    let m;
    while ((m = STEP_RE.exec(content)) !== null) {
      const pattern = m[3];
      const normalized = normalise(pattern);
      const entry = { keyword: m[1], pattern, normalized, file: rel };
      steps.push(entry);
      // First definition wins for the by-normalised lookup (duplicates are a bddgen error anyway).
      if (!byNormalized.has(normalized)) byNormalized.set(normalized, entry);
    }
  }
  return { steps, byNormalized };
}
