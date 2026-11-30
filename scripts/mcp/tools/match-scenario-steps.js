/**
 * match-scenario-steps.js - Authoring-time reuse check. Given a scenario .md, classify
 * each line against the live step catalog as reused, near-match, or new.
 */

import { readFileSync } from 'fs';
import { assertPathInScope, assertFileExists } from '../lib/path-guard.js';
import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import { parseScenarios } from '../lib/scenario-parser.js';
import { parameterise, normalise } from '../lib/step-expression.js';
import { loadStepCatalog } from '../lib/step-catalog.js';
import { jaccard, tokenise } from '../lib/similarity.js';

export async function matchScenarioSteps({ scenarioPath, threshold = 0.6 } = {}) {
  try {
    if (!scenarioPath || typeof scenarioPath !== 'string') {
      throw new MCPValidationError(
        'scenarioPath must be a non-empty string.',
        ERROR_CODES.INVALID_INPUT,
        'Provide a relative path to a scenario .md file (e.g. "scenarios/api/mulesoft.md").',
        scenarioPath
      );
    }
    if (typeof threshold !== 'number' || threshold <= 0 || threshold > 1) {
      throw new MCPValidationError(
        'threshold must be a number in the range (0, 1].',
        ERROR_CODES.INVALID_INPUT,
        'Use a value like 0.6. Lower it to surface looser matches; raise it for near-identical only.',
        threshold
      );
    }

    const resolved = assertPathInScope(scenarioPath);
    assertFileExists(resolved);
    const scenarios = parseScenarios(readFileSync(resolved, 'utf-8'));
    if (scenarios.length === 0) {
      return makeError(ERROR_CODES.PARSE_ERROR, 'No scenario blocks found.', 'Add at least one "## Scenario: <title>" block.', scenarioPath);
    }

    const { steps: catalog, byNormalized } = loadStepCatalog();
    const reused = [];
    const near = [];
    const newSteps = [];

    for (const s of scenarios) {
      for (const [keyword, items] of [
        ['Given', s.preconditions],
        ['When', s.actions],
        ['Then', s.expectedResults],
      ]) {
        for (const line of items) {
          const { pattern } = parameterise(line);
          const key = normalise(pattern);
          const exact = byNormalized.get(key);
          if (exact) {
            reused.push({ scenario: s.title, keyword, line, canonical: exact.pattern, source: exact.file });
            continue;
          }
          const best = bestMatch(key, catalog);
          if (best && best.similarity >= threshold) {
            near.push({
              scenario: s.title,
              keyword,
              line,
              pattern,
              suggestion: best.entry.pattern,
              source: best.entry.file,
              similarity: Number(best.similarity.toFixed(3)),
            });
          } else {
            newSteps.push({ scenario: s.title, keyword, line, pattern });
          }
        }
      }
    }

    return {
      scenarioPath,
      scenarios: scenarios.length,
      catalogSize: byNormalized.size,
      summary: { reused: reused.length, near: near.length, new: newSteps.length },
      reused,
      near,
      newSteps,
      advice: newSteps.length > 0
        ? 'New steps found. Reuse an existing steps/common/* step if one already '
          + 'covers this action or assertion. If the step is genuinely app-specific, '
          + 'add it to a page object under steps/pages/<Area>.page.js with a thin '
          + 'delegating steps/pages/<area>.steps.js step — see steps/README.md.'
        : null,
    };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}

function bestMatch(key, catalog) {
  /**
   * Highest-similarity catalog entry for a normalised pattern (token Jaccard).
   * Both `key` and `entry.normalized` are already lowercased by `normalise()` upstream -
   * `tokenise()` also lowercases internally, so this is a defensive no-op here, not a
   * behavior-defining step. Do not pass un-normalised (mixed-case-significant) input.
   */
  const a = tokenise(key, { extraChars: '{}' });
  let best = null;
  for (const entry of catalog) {
    const similarity = jaccard(a, tokenise(entry.normalized, { extraChars: '{}' }));
    if (!best || similarity > best.similarity) best = { entry, similarity };
  }
  return best;
}
