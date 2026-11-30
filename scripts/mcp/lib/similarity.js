/**
 * similarity.js - Shared token-Jaccard similarity helpers used by find_duplicate_scenarios
 * (prose Actions/Expected-Results overlap) and match_scenario_steps (Cucumber step-pattern
 * overlap). Centralising this keeps the two tools' notions of "similar" from silently
 * diverging as either one evolves.
 */

import { escapeRegExp } from './step-expression.js';

/**
 * Tokenise text into a lowercased Set of words for Jaccard comparison.
 * @param {string} text - Raw text to tokenise.
 * @param {{ stopWords?: Set<string>, minLength?: number, extraChars?: string }} [options]
 *   stopWords - Words to drop entirely (e.g. "the", "a"). Default: none.
 *   minLength - Keep only words with length > minLength. Default: 0 (keep all non-empty).
 *   extraChars - Additional literal characters (besides a-z0-9) treated as part of a word,
 *     e.g. '{}' so a Cucumber placeholder like "{string}" survives as a single token
 *     instead of being split into "{", "string", "}".
 * @returns {Set<string>} Token set.
 */
export function tokenise(text, { stopWords = new Set(), minLength = 0, extraChars = '' } = {}) {
  const safeExtraChars = escapeRegExp(extraChars);
  const disallowed = new RegExp(`[^a-z0-9${safeExtraChars}\\s]`, 'g');
  return new Set(
    text.toLowerCase()
      .replace(disallowed, ' ')
      .split(/\s+/)
      .filter((word) => word.length > minLength && !stopWords.has(word))
  );
}

/**
 * Set intersection.
 * @param {Set<string>} a
 * @param {Set<string>} b
 * @returns {Set<string>} Elements present in both sets.
 */
export function intersect(a, b) {
  const out = new Set();
  for (const x of a) if (b.has(x)) out.add(x);
  return out;
}

/**
 * Jaccard similarity coefficient between two token sets: |A âˆ© B| / |A âˆª B|.
 * Two empty sets are defined as 0 similarity (no evidence of overlap, not divide-by-zero).
 * @param {Set<string>} a
 * @param {Set<string>} b
 * @returns {number} Similarity in [0, 1].
 */
export function jaccard(a, b) {
  if (a.size === 0 && b.size === 0) return 0;
  const inter = intersect(a, b).size;
  return inter / (a.size + b.size - inter);
}
