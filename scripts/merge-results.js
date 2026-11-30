/**
 * merge-results.js
 *
 * Merges two or more Playwright JSON reporter output files (e.g. one per
 * `playwright test` invocation in the same CI job) into a single
 * playwright-report/results.json, so downstream consumers (scrub-artifacts.js,
 * send-report-email.js, scripts/execution-summary.js + sendToTeams.js) report on
 * every test that ran in the job, not just the last invocation.
 *
 * Why this exists: the built-in JSON reporter overwrites its outputFile on every
 * `playwright test` run. regression.yml runs functional tests and API tests as two
 * separate invocations in the same job — without merging, the API run's results.json
 * silently replaced the functional run's, so notifications only ever showed the
 * API test count.
 *
 * Why the inputs live in playwright-report/functional/ and playwright-report/api/,
 * not directly in playwright-report/: Playwright's html reporter clears its entire
 * outputFolder at the start of EVERY invocation. Writing both invocations' JSON output
 * straight into playwright-report/ meant the second invocation's html reporter silently
 * deleted the first invocation's file before this script ever ran — confirmed from a
 * real CI run's logs (functional passed 62 tests, but by the time this script ran only
 * the API json still existed). Giving each invocation its own subfolder (also used as
 * its PLAYWRIGHT_HTML_OUTPUT_DIR, see playwright.config.js) means each run's html
 * reporter only ever clears its own subfolder, never the other one, and both full
 * standalone HTML reports + this script's inputs survive until it merges them into
 * playwright-report/results.json at the end of the job.
 *
 * Source files are deleted after a successful merge so they are never uploaded
 * un-scrubbed (scrub-artifacts.js only scrubs the final results.json). The standalone
 * per-category HTML reports (index.html + data/) are left in place for
 * build-report-index.js to link to separately.
 *
 * Usage: node scripts/merge-results.js [file1.json file2.json ...]
 * Default inputs (only those that exist are merged):
 *   playwright-report/functional/results.json
 *   playwright-report/api/results.json
 * Output: playwright-report/results.json
 */

import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'fs';

const OUTPUT_FILE = 'playwright-report/results.json';
const DEFAULT_INPUTS = [
  'playwright-report/functional/results.json',
  'playwright-report/api/results.json',
];

const requestedPaths = process.argv.slice(2).length > 0 ? process.argv.slice(2) : DEFAULT_INPUTS;
const missingPaths = requestedPaths.filter((path) => !existsSync(path));
const inputPaths = requestedPaths.filter((path) => existsSync(path));

// Loud, not silent: a missing expected report almost always means that invocation's
// `playwright test` step produced no JSON at all (e.g. crashed, got killed, or matched
// zero tests before the reporter's onEnd ran) — surface that instead of quietly
// publishing a partial (e.g. API-only) report as if it were complete.
for (const path of missingPaths) {
  console.warn(`[merge-results] WARNING: expected result file not found, skipping: ${path}`);
}

if (inputPaths.length === 0) {
  console.log('[merge-results] No input result files found — nothing to merge.');
  process.exit(0);
}

const reports = inputPaths.map((path) => JSON.parse(readFileSync(path, 'utf-8')));

function countTests(suite) {
  const own = (suite.specs ?? []).reduce((sum, spec) => sum + (spec.tests?.length ?? 0), 0);
  return own + (suite.suites ?? []).reduce((sum, child) => sum + countTests(child), 0);
}

for (const [i, report] of reports.entries()) {
  const testCount = (report.suites ?? []).reduce((sum, suite) => sum + countTests(suite), 0);
  const suiteCount = report.suites?.length ?? 0;
  console.log(
    `[merge-results] ${inputPaths[i]}: ${testCount} test(s) across ${suiteCount} top-level suite(s)`
  );
}

const merged = {
  config: reports[0].config,
  suites: reports.flatMap((report) => report.suites ?? []),
  errors: reports.flatMap((report) => report.errors ?? []),
  stats: {
    startTime: reports
      .map((report) => report.stats?.startTime)
      .filter(Boolean)
      .sort()[0] ?? new Date().toISOString(),
    duration: reports.reduce((sum, report) => sum + (report.stats?.duration ?? 0), 0),
    expected: reports.reduce((sum, report) => sum + (report.stats?.expected ?? 0), 0),
    unexpected: reports.reduce((sum, report) => sum + (report.stats?.unexpected ?? 0), 0),
    skipped: reports.reduce((sum, report) => sum + (report.stats?.skipped ?? 0), 0),
    flaky: reports.reduce((sum, report) => sum + (report.stats?.flaky ?? 0), 0),
  },
};

writeFileSync(OUTPUT_FILE, JSON.stringify(merged), 'utf-8');
console.log(`[merge-results] Merged ${inputPaths.join(', ')} -> ${OUTPUT_FILE}`);

for (const path of inputPaths) {
  unlinkSync(path);
}
