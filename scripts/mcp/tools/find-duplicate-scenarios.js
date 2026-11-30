import { readFileSync } from 'fs';
import { extname, relative, basename } from 'path';
import {
  assertPathInScope,
  assertFileSize,
  workspaceRoot,
  MAX_FILE_SIZE,
} from '../lib/path-guard.js';
import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import { jaccard, intersect, tokenise } from '../lib/similarity.js';
import { walkFiles } from '../lib/walk-files.js';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'to', 'of', 'is', 'are', 'on', 'in', 'for',
  'with', 'that', 'this', 'then', 'when', 'given', 'should', 'i', 'see', 'page',
]);

/**
 * Find pairs of scenarios whose Actions + Expected Results overlap above a
 * similarity threshold - a likely-duplicate detector that complements
 * diff_scenarios_vs_features (which only finds orphans, not semantic dupes).
 *
 * @param {{ path?: string, threshold?: number }} [input]
 * @returns {{ scanned: number, threshold: number, pairs: Array }}
 */
export async function findDuplicateScenarios({ path = 'scenarios', threshold = 0.8 } = {}) {
  try {
    if (typeof threshold !== 'number' || threshold <= 0 || threshold > 1) {
      throw new MCPValidationError(
        'threshold must be a number in the range (0, 1].',
        ERROR_CODES.INVALID_INPUT,
        'Use a value like 0.8. Lower it to catch looser overlaps; ' +
        'raise it for near-identical only.',
        threshold
      );
    }

    const resolved = assertPathInScope(path);
    const scenarios = [];
    for (const file of walkFiles(resolved, isDuplicateCandidate)) {
      assertFileSize(file, MAX_FILE_SIZE); // walks many files; cap each before reading
      for (const s of extractScenarios(file)) scenarios.push(s);
    }

    const pairs = [];
    for (let i = 0; i < scenarios.length; i++) {
      for (let j = i + 1; j < scenarios.length; j++) {
        const similarity = jaccard(scenarios[i].tokens, scenarios[j].tokens);
        if (similarity >= threshold) {
          pairs.push({
            a: scenarios[i].ref,
            b: scenarios[j].ref,
            similarity: Number(similarity.toFixed(3)),
            sharedTerms: [...intersect(scenarios[i].tokens, scenarios[j].tokens)].slice(0, 12),
          });
        }
      }
    }

    pairs.sort((x, y) => y.similarity - x.similarity);
    return { scanned: scenarios.length, threshold, pairs };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}

// --- helpers -------------------------------------------------------------

/** True for scenario markdown files, excluding READMEs. */
function isDuplicateCandidate(file) {
  return extname(file) === '.md' && !/^readme$/i.test(basename(file, '.md'));
}

/** Split a file into scenarios and tokenise the comparison-relevant sections. */
function extractScenarios(file) {
  const content = readFileSync(file, 'utf-8');
  const blocks = content.split(/^## Scenario:/m).slice(1);
  const rel = relative(workspaceRoot, file);
  return blocks.map((block) => {
    const title = block.split('\n')[0].trim();
    const text = `${section(block, 'Actions')} ${section(block, 'Expected Results')}`;
    return {
      ref: `${rel} — ${title}`,
      tokens: tokenise(text, { stopWords: STOP_WORDS, minLength: 2 }),
    };
  });
}

/** Pull the body of one **Section:** up to the next bold section header. */
function section(block, name) {
  const re = new RegExp(`\\*\\*${name}:\\*\\*([\\s\\S]*?)(?=\\n\\*\\*[A-Z]|$)`);
  return (block.match(re)?.[1] ?? '').trim();
}

