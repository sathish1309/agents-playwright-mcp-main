/**
 * scripts/run-multi-site-suite.js
 *
 * Runs bddgen + a Playwright suite once per multi-env site (fixtures/test-data/sites.js
 * MULTI_ENV_SITES), so `npm run test:smoke` (etc.) exercises every brand site with one
 * command. Single-URL wildcard sites are never iterated here - they're only reached via
 * cross-site navigation steps from within another site's scenarios.
 *
 * NOTE: CI workflows (.github/workflows/*.yml) call `npx playwright test` directly and do
 * NOT go through these npm scripts, so this file has no effect on CI runtime today. It is
 * a local/manual dev-loop convenience only, until a workflow is deliberately updated to use it.
 *
 * The site list is never hardcoded here - it is derived from MULTI_ENV_SITES, so adding a
 * new multi-env site to sites.js is the only change needed for it to be picked up.
 *
 * Usage:
 *   node scripts/run-multi-site-suite.js <smoke|regression|visual> [env] [-- extra args]
 *
 * Add `--browserstack` (anywhere in the args) to run against BrowserStack instead of
 * locally: selects the curated set of scenarios tagged @browser-stack in their .feature
 * file, ignoring the suite argument's own @smoke/@regression/@visual-smoke tag (the suite
 * argument still controls local-only concerns like which projects/site-iteration apply).
 *   node scripts/run-multi-site-suite.js smoke --browserstack
 */
import { spawnSync } from 'node:child_process';
import { MULTI_ENV_SITES } from '../fixtures/test-data/sites.js';
import { VALID_ENVS } from '../fixtures/test-data/environments.js';

const SUITE_CONFIG = {
  smoke: { projects: ['--project=functional'], grep: '@smoke' },
  regression: { projects: ['--project=functional'], grep: '@regression' },
  visual: { projects: ['--project=visual', '--project=visual-mobile'], grep: '@visual-smoke' },
};
const VALID_SUITES = Object.keys(SUITE_CONFIG);

// BrowserStack real-device/browser minutes are reserved for an explicitly curated set of
// UI scenarios tagged @browser-stack in their .feature file -- not derived from @smoke/
// @regression, so the suite argument only picks which site-iteration/project settings
// apply locally and is ignored for tag selection once --browserstack is set.
const BROWSERSTACK_GREP = '@browser-stack';


// `--browserstack` runs each site's playwright invocation as `browserstack-node-sdk
// playwright test ...` (the literal top-level command the SDK instruments) instead of
// `browserstack-node-sdk node run-multi-site-suite.js ...` -- wrapping the SDK around
// this orchestrator script instead of the actual `playwright test` invocation makes the
// SDK fall back to a generic vanilla-node/selenium-webdriver agent and crash, since it
// never sees a `playwright test` process to instrument.
const browserstackIndex = process.argv.indexOf('--browserstack');
const runOnBrowserStack = browserstackIndex !== -1;
const cliArgs = runOnBrowserStack
  ? [...process.argv.slice(2, browserstackIndex), ...process.argv.slice(browserstackIndex + 1)]
  : process.argv.slice(2);

const suite = cliArgs[0] ?? 'smoke';
const thirdArg = cliArgs[1];
const hasExplicitEnv = Boolean(thirdArg) && VALID_ENVS.includes(thirdArg);
const envName = hasExplicitEnv ? thirdArg : 'stage';
const rawPassthrough = hasExplicitEnv ? cliArgs.slice(2) : cliArgs.slice(1);
// Strip a single leading literal `--` so flags after it (per the documented
// `[-- extra args]` usage) reach playwright as real options, not a positional
// glob after an end-of-options marker.
const passthrough = rawPassthrough[0] === '--' ? rawPassthrough.slice(1) : rawPassthrough;

if (!VALID_SUITES.includes(suite)) {
  console.error(`Invalid suite "${suite}". Valid values: ${VALID_SUITES.join(', ')}`);
  process.exit(1);
}
if (thirdArg && !hasExplicitEnv && !thirdArg.startsWith('-')) {
  console.error(`Invalid env "${thirdArg}". Valid values: ${VALID_ENVS.join(', ')}`);
  process.exit(1);
}

/**
 * Spawns a command synchronously, streaming its stdout/stderr through to this process,
 * and optionally tolerating a "No tests found" outcome instead of treating it as failure.
 * @param {string} cmd - Executable to run.
 * @param {string[]} args - Arguments to pass to the executable.
 * @param {NodeJS.ProcessEnv} env - Environment variables for the child process.
 * @param {{ allowNoTests?: boolean }} [options] - Behavior options.
 * @returns {{ status: number, noTestsFound: boolean }} Exit status and whether no tests ran.
 */
function run(cmd, args, env, { allowNoTests = false } = {}) {
  const result = spawnSync(cmd, args, {
    env,
    shell: process.platform === 'win32',
    encoding: 'utf8',
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  const combinedOutput = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
  const noTestsFound = /No tests found/i.test(combinedOutput);
  if (allowNoTests && noTestsFound) return { status: 0, noTestsFound: true };
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (typeof result.status === 'number' && result.status !== 0) process.exit(result.status);
  return { status: result.status ?? 0, noTestsFound: false };
}

let executedSites = 0;
for (const site of MULTI_ENV_SITES) {
  const runEnv = { ...process.env, SITE: site, TEST_ENV: envName };
  run('npx', ['bddgen'], runEnv);
  const config = SUITE_CONFIG[suite];
  const playCmd = runOnBrowserStack ? ['browserstack-node-sdk', 'playwright'] : ['playwright'];
  // browserstack-node-sdk rewrites playwright.config.js at runtime, replacing our project
  // names with one project per browserstack.yml platform (e.g. "-26.4:OSX
  // Tahoe-browserstack") -- passing through our local --project=<name> flags fails with
  // "Project(s) ... not found", so only forward --grep on BrowserStack runs.
  const projectArgs = runOnBrowserStack ? [] : config.projects;
  const grepPattern = runOnBrowserStack ? BROWSERSTACK_GREP : config.grep;
  const playResult = run(
    'npx',
    [...playCmd, 'test', ...projectArgs, '--grep', grepPattern, ...passthrough],
    runEnv,
    { allowNoTests: true }
  );
  if (playResult.noTestsFound) {
    console.log(`[multi-site-suite] No ${suite} tests found for site "${site}"; continuing.`);
    continue;
  }
  executedSites += 1;
}

if (executedSites === 0) {
  console.error(
    `[multi-site-suite] No ${suite} tests ran for any site. Check your @${suite} tags.`
  );
  process.exit(1);
}
