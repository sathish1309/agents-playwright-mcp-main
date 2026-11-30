/**
 * step-expression.js - Shared logic for turning a plain-English scenario line into a
 * canonical Cucumber expression, and for normalising patterns for comparison. Used by
 * both generate_feature_skeleton and match_scenario_steps so the two always agree.
 */

import { DIVISIONS } from '../../../fixtures/test-data/divisions.js';

export const DIVISION_TERMS = [...new Set(DIVISIONS.flatMap((d) => [d.navLabel, d.displayName]))]
  .sort((a, b) => b.length - a.length);

/**
 * Turn a plain-English step line into a reusable Cucumber expression: quoted literals
 * become {string}, recognised division names become {division}, and a bare
 * "<name>" Scenario Outline placeholder becomes "{name}" (so an Outline's <site>/
 * <division> placeholders line up with the framework's own {site}/{division} custom
 * parameter types for reuse detection). A placeholder written inside quotes, e.g.
 * "<domain>", is already absorbed into {string} by the quoted-literal rule below —
 * this is correct, since that is exactly what the substituted value will be at
 * runtime. Scans left-to-right so the captured argument order matches the function
 * signature.
 * @param {string} text
 * @returns {{ pattern: string, argNames: string[] }}
 */
export function parameterise(text) {
  const divAlt = DIVISION_TERMS.map(escapeRegExp).join('|');
  const re = new RegExp(
    `"[^"]*"|'[^']*'|<(\\w+)>${divAlt ? `|\\b(?:${divAlt})\\b` : ''}`,
    'g'
  );
  let count = 0;
  const pattern = text.replace(re, (match, placeholderName) => {
    count += 1;
    if (placeholderName) return `{${placeholderName}}`;
    return match[0] === '"' || match[0] === "'" ? '{string}' : '{division}';
  });
  return { pattern, argNames: Array.from({ length: count }, (_, i) => `arg${i + 1}`) };
}

export function normalise(pattern) {
  return pattern.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Escape a string for safe use inside a `new RegExp(...)` pattern.
 * @param {string} value - Raw string to escape.
 * @returns {string} The value with regex metacharacters escaped.
 */
export function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
