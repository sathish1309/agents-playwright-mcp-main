import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import { workspaceRoot } from '../lib/path-guard.js';
import { pathToFileURL } from 'url';

// Lazily loaded from fixtures/test-data/environments.js to avoid
// circular-import issues and to keep the MCP lib self-contained at init time.
let _environmentsModule = null;
async function getEnvironmentsModule() {
  if (!_environmentsModule) {
    const url = pathToFileURL(`${workspaceRoot}/fixtures/test-data/environments.js`).href;
    _environmentsModule = await import(url);
  }
  return _environmentsModule;
}

// Lazily loaded from fixtures/test-data/sites.js - same pattern as
// getEnvironmentsModule() above.
let _sitesModule = null;
async function getSitesModule() {
  if (!_sitesModule) {
    const url = pathToFileURL(`${workspaceRoot}/fixtures/test-data/sites.js`).href;
    _sitesModule = await import(url);
  }
  return _sitesModule;
}

/**
 * Validate an environment name against fixtures/test-data/environments.js and return
 * its resolved config. When a site is provided, it is validated against
 * fixtures/test-data/sites.js and the returned config includes the site-specific
 * baseUrl. Without a site, falls back to the original solventum-only behavior by
 * temporarily setting process.env.TEST_ENV to read the config, then restoring it -
 * safe only because MCP tests run serially (see the inline comment in this file for
 * why).
 * @param {{ env: string, site?: string }} options
 * @returns {{ valid: boolean, config: object | null, advice: string }}
 */
export async function validateEnvironment({ env, site } = {}) {
  try {
    // VALID_ENVS is sourced from fixtures/test-data/environments.js (single source of
    // truth) rather than a hardcoded copy, so it never drifts when an env is added.
    const envMod = await getEnvironmentsModule();
    const validEnvs = envMod.VALID_ENVS ?? Object.keys(envMod.ENVIRONMENTS ?? {});
    if (!env || typeof env !== 'string') {
      throw new MCPValidationError(
        'env must be a non-empty string.',
        ERROR_CODES.INVALID_INPUT,
        `Valid values: ${validEnvs.join(', ')}`,
        env
      );
    }
    if (!validEnvs.includes(env)) {
      return {
        valid: false,
        config: null,
        advice: `Unknown environment "${env}". Valid values: ${validEnvs.join(', ')}`,
      };
    }
    if (site) {
      // VALID_SITES is sourced from fixtures/test-data/sites.js (single source of
      // truth) so it never drifts when a site is added.
      const sitesMod = await getSitesModule();
      if (!sitesMod.VALID_SITES.includes(site)) {
        return {
          valid: false,
          config: null,
          advice: `Unknown site "${site}". Valid values: ${sitesMod.VALID_SITES.join(', ')}`,
        };
      }
      const config = sitesMod.getSiteEnv(site, env);
      return { valid: true, config, advice: '' };
    }
    // No site - fall back to solventum (original behavior, backward compatible).
    // environments.js exports getEnv() which reads process.env.TEST_ENV.
    // NOTE: this mutates the process-global TEST_ENV to obtain the requested env's
    // config, then restores it in the finally block. This is only safe because the MCP
    // test config runs serially (workers: 1, fullyParallel: false in
    // scripts/mcp/tests/playwright.mcp.config.js); parallel calls could race on TEST_ENV.
    const prev = process.env.TEST_ENV;
    process.env.TEST_ENV = env;
    let config;
    try {
      config = envMod.getEnv();
    } finally {
      if (prev === undefined) delete process.env.TEST_ENV;
      else process.env.TEST_ENV = prev;
    }
    return { valid: true, config, advice: '' };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}
