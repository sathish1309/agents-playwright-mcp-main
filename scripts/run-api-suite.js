/**
 * scripts/run-api-suite.js
 *
 * Runs bddgen + `playwright test --project=api`. Unlike the UI suites (which default to
 * `stage`), API tests default TEST_ENV to `dev` when unset, matching the api.yml CI
 * workflow default. Set TEST_ENV explicitly (e.g. `TEST_ENV=qa npm run test:api`) to
 * target another environment - the explicit value always wins.
 *
 * Usage:
 *   npm run test:api
 *   TEST_ENV=qa npm run test:api
 */
import { spawnSync } from 'node:child_process';

const runEnv = { ...process.env, TEST_ENV: process.env.TEST_ENV ?? 'dev' };

/**
 * Spawns a command synchronously, streaming its stdout/stderr through to this process.
 * @param {string} cmd - Executable to run.
 * @param {string[]} args - Arguments to pass to the executable.
 * @returns {void}
 */
function run(cmd, args) {
  const result = spawnSync(cmd, args, {
    env: runEnv,
    shell: process.platform === 'win32',
    stdio: 'inherit',
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (typeof result.status === 'number' && result.status !== 0) process.exit(result.status);
}

run('npx', ['bddgen']);
run('npx', ['playwright', 'test', '--project=api']);
