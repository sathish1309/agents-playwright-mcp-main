import { ERROR_CODES, makeError } from '../lib/errors.js';
import { workspaceRoot } from '../lib/path-guard.js';
import { pathToFileURL } from 'url';

// Lazily loaded from fixtures/test-data/environments.js to avoid
// circular-import issues and to keep the MCP lib self-contained at init time.
// (Same pattern as tools/validate-environment.js - keep the two in sync.)
let _environmentsModule = null;
async function getEnvironmentsModule() {
  if (!_environmentsModule) {
    const url = pathToFileURL(`${workspaceRoot}/fixtures/test-data/environments.js`).href;
    _environmentsModule = await import(url);
  }
  return _environmentsModule;
}

/**
 * Produce a blank v5.1 scenario markdown template for a new test topic, with tags and
 * environment pre-filled (auth tags added automatically when env requires
 * authentication).
 * @param {{ topic: string, tags?: string[], env?: string, site?: string }} options - env
 *   defaults to "stage"; valid values come from fixtures/test-data/environments.js.
 *   site is optional (e.g. "solventum", "littmann") and adds a **Site:** line when set.
 * @returns {{ template: string }}
 */
export async function suggestScenarioTemplate({
  topic, tags = [], env = 'stage', site, featureTitle,
} = {}) {
  try {
    if (!topic || typeof topic !== 'string' || topic.trim() === '') {
      return makeError(
        ERROR_CODES.INVALID_INPUT,
        'topic must be a non-empty string.',
        'Provide a short description of what to test, e.g. "Medical division navigation".',
        topic
      );
    }
    // VALID_ENVS is sourced from fixtures/test-data/environments.js (single source of
    // truth) rather than a hardcoded copy, so it never drifts when an env is added.
    const mod = await getEnvironmentsModule();
    const validEnvs = mod.VALID_ENVS ?? Object.keys(mod.ENVIRONMENTS ?? {});
    if (!validEnvs.includes(env)) {
      return makeError(
        ERROR_CODES.INVALID_INPUT,
        `Invalid env "${env}".`,
        `Valid values: ${validEnvs.join(', ')}`,
        env
      );
    }
    const authEnvs = mod.AUTH_ENVS ?? [];
    const authTags = authEnvs.includes(env) ? ['@requires-auth', '@uses-synthetic-data'] : [];
    const allTags = [...new Set(['@smoke', ...tags, ...authTags])].join(' ');
    const siteField = site ? `**Site:** ${site}\n` : '';
    const featureHeading = featureTitle ? `# ${featureTitle}\n\n` : '';
    const template =
      `${featureHeading}## Scenario: ${topic}\n\n**Tags:** ${allTags}\n` +
      `**Environment:** ${env}\n${siteField}` +
      `**Preconditions:**\n  - (describe what must be true before the test starts)\n\n` +
      `**Actions:**\n  1. (describe the first user action)\n` +
      `  2. (describe the second user action)\n\n` +
      `**Expected Results:**\n  - (describe what should be true after the actions)\n`;
    return { template };
  } catch (err) {
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}
