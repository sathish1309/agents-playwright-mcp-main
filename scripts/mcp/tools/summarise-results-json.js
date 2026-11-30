import { readFileSync } from 'fs';
import { assertPathInScope, assertFileExists, assertFileSize } from '../lib/path-guard.js';
import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import { parseResults } from '../../lib/results-parser.js';

/**
 * Parse a Playwright JSON report (results.json) into pass/fail/flaky stats plus the
 * first 10 failing or timed-out scenarios.
 * @param {{ path: string }} options - Path to results.json, relative to the workspace
 *   root.
 * @returns {{ stats: object, scenarios: object[], topFailures: object[] }}
 */
export async function summariseResultsJson({ path } = {}) {
  try {
    if (!path || typeof path !== 'string') {
      throw new MCPValidationError('path must be a non-empty string.', ERROR_CODES.INVALID_INPUT, 'Provide a relative path to results.json (default: "playwright-report/results.json").', path);
    }
    const resolved = assertPathInScope(path);
    assertFileExists(resolved);
    assertFileSize(resolved);
    let results;
    try {
      results = JSON.parse(readFileSync(resolved, 'utf-8'));
    } catch {
      throw new MCPValidationError('results.json could not be parsed as JSON.', ERROR_CODES.INVALID_JSON, 'Ensure the file is a valid Playwright JSON report.', path);
    }
    if (!results.suites && !results.stats) {
      throw new MCPValidationError('Does not look like a Playwright report.', ERROR_CODES.INVALID_JSON, 'Expected .suites array or .stats object.', path);
    }
    const { stats, scenarios } = parseResults(results);
    const topFailures = scenarios.filter((s) => s.status === 'failed' || s.status === 'timedOut').slice(0, 10);
    return { stats, scenarios, topFailures };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}
