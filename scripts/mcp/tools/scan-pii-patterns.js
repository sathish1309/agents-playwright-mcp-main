import { readFileSync } from 'fs';
import { assertPathInScope, assertFileExists, assertFileSize, workspaceRoot } from '../lib/path-guard.js';
import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import { pathToFileURL } from 'url';

/**
 * Scan inline text or a file for PII patterns (scripts/pii-patterns.js), without
 * writing or modifying anything.
 * @param {{ text?: string, path?: string }} options - Provide exactly one of the two.
 * @returns {{ matches: Array<{ pattern: string, redactedValue: string, index: number, sample: string }>, clean: boolean }}
 */
export async function scanPiiPatterns({ text, path } = {}) {
  try {
    if (!text && !path) {
      throw new MCPValidationError('Provide either text or path.', ERROR_CODES.INVALID_INPUT, 'Pass text for inline scanning or path for file scanning.');
    }
    let content = text;
    if (path) {
      const resolved = assertPathInScope(path);
      assertFileExists(resolved);
      assertFileSize(resolved);
      content = readFileSync(resolved, 'utf-8');
    }
    const { PII_PATTERNS } = await import(pathToFileURL(`${workspaceRoot}/scripts/pii-patterns.js`).href);
    const matches = [];
    for (const { pattern, replacement } of PII_PATTERNS) {
      const re = new RegExp(pattern.source, pattern.flags);
      let match;
      while ((match = re.exec(content)) !== null) {
        matches.push({ pattern: pattern.source, redactedValue: replacement, index: match.index, sample: match[0].slice(0, 40) });
        if (!pattern.flags.includes('g')) break;
        // Advance past zero-width matches to prevent infinite loop
        if (re.lastIndex === match.index) re.lastIndex++;
      }
    }
    return { matches, clean: matches.length === 0 };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}
