import { pathToFileURL } from 'url';
import { workspaceRoot } from '../lib/path-guard.js';
import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';

const VALID_CATEGORIES = [
  'skus', 'search-terms', 'navigation', 'divisions', 'environments', 'sites', 'littmann-urls',
];

const MODULE_MAP = {
  'skus': 'fixtures/test-data/skus.js',
  'search-terms': 'fixtures/test-data/search-terms.js',
  'navigation': 'fixtures/test-data/navigation.js',
  'divisions': 'fixtures/test-data/divisions.js',
  'environments': 'fixtures/test-data/environments.js',
  'sites': 'fixtures/test-data/sites.js',
  'littmann-urls': 'fixtures/test-data/littmann-urls.js',
};

/**
 * Load a fixtures/test-data/*.js module by category and return its named exports
 * (minus the default export, if any). For category="skus" with an env, returns only
 * that env's SKU data.
 * @param {{ category: string, env?: string }} options - category is one of "skus",
 *   "search-terms", "navigation", "divisions", "environments", "sites", "littmann-urls".
 * @returns {{ data: object, hint?: string }}
 */
export async function lookupTestData({ category, env }) {
  try {
    if (!VALID_CATEGORIES.includes(category)) {
      throw new MCPValidationError(`Unknown category "${category}".`, ERROR_CODES.INVALID_INPUT, `Valid categories: ${VALID_CATEGORIES.join(', ')}`, category);
    }
    const modUrl = pathToFileURL(`${workspaceRoot}/${MODULE_MAP[category]}`).href;
    const mod = await import(modUrl);
    // Note: Node.js ESM caches modules after first import.
    // Env-var overrides (e.g. ALGOLIA_TEST_SKU) are read at module-evaluation time and
    // will not change between calls if the process is long-lived.
    if (category === 'skus' && env) {
      if (!mod.SKUS) {
        return makeError(ERROR_CODES.PARSE_ERROR, 'skus.js does not export SKUS.', 'Check fixtures/test-data/skus.js exports a SKUS object.');
      }
      const skuData = mod.SKUS[env];
      if (!skuData) {
        return makeError(ERROR_CODES.INVALID_INPUT, `No SKU data for env "${env}".`, `Valid envs: ${Object.keys(mod.SKUS).join(', ')}`, env);
      }
      return { data: skuData };
    }
    if (env && category !== 'skus') {
      // env is only meaningful for category='skus'; return all data with a hint
      // eslint-disable-next-line no-unused-vars
      const { default: _ignored, ...data } = mod;
      return { data, hint: `env="${env}" is ignored for category="${category}" — env filtering is only supported for category="skus"` };
    }
    // eslint-disable-next-line no-unused-vars
    const { default: _ignored, ...data } = mod;
    return { data };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}
