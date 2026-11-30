import { statSync } from 'fs';
import { dirname } from 'path';
import { assertPathInScope, assertFileExists } from '../lib/path-guard.js';
import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import { lint } from '../../../scripts/lint-scenarios.js';

/**
 * Run the v5.1 scenario-template linter (scripts/lint-scenarios.js) against a single
 * file or an entire directory of scenario markdown files.
 * @param {{ path: string }} options - File or directory path, relative to the
 *   workspace root.
 * @returns {{ errors: string[], warnings: string[], scenarioCount: number }}
 */
export async function lintScenario({ path } = {}) {
  try {
    if (!path || typeof path !== 'string') {
      throw new MCPValidationError('path must be a non-empty string.', ERROR_CODES.INVALID_INPUT, 'Provide a relative path to a scenario file or directory (e.g. "scenarios" or "scenarios/ui/search-bar-url-handling.md").', path);
    }
    const resolved = assertPathInScope(path);
    assertFileExists(resolved);
    const stat = statSync(resolved);
    const dir = stat.isDirectory() ? resolved : dirname(resolved);
    return lint({ dir });
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}
