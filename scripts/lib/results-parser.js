/**
 * results-parser.js
 *
 * Single source of truth for parsing a Playwright JSON report (results.json) into
 * summary stats and a flat scenario list. Shared by:
 *   - scripts/build-report-index.js   (GitHub Pages index + trends)
 *   - scripts/send-report-email.js    (HTML email report)
 *   - scripts/mcp/tools/summarise-results-json.js (MCP tool)
 *   - scripts/mcp/tools/diagnose-test-failure.js  (MCP tool)
 *   - scripts/mcp/lib/locate-locator-definitions.js  (imports categorizeFailure's
 *     category strings)
 *
 * Replaces three near-duplicate walkers that had drifted apart.
 */

// Strips ANSI/SGR colour escape sequences (e.g. ESC + "[31m") that Playwright embeds
// directly in error.message/error.stack — confirmed against a real captured JSON
// reporter output, not assumed. Left unstripped, these sequences break substring/regex
// matching on the "Locator:"/"Expected:"/"Received:" lines below. Built via
// String.fromCharCode rather than a literal control character in the regex, so ESLint's
// no-control-regex rule (a real security/readability rule, not noise) stays satisfied.
const ESC = String.fromCharCode(27);
const ANSI_RE = new RegExp(`${ESC}\\[[0-9;]*m`, 'g');

// Network/navigation failures. Deliberately narrow to codes with no ambiguity — a plain
// "Timeout" is not included here because a locator-not-found failure also reports a
// "Timeout:" line (see extractLocatorDetails), so a broad timeout match would
// misclassify a selector-change failure as an environment issue.
const ENVIRONMENT_ERROR_RE = /net::ERR_|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND/i;

/**
 * Extract Playwright's own structured Locator:/Expected:/Received: lines (and whether
 * the failure was an "element(s) not found" existence failure) from a failure message,
 * when present. These lines carry the actual diagnostic detail (the specific locator,
 * expected vs. received state) that the first line of the message alone omits.
 *
 * Note: a "not found" existence failure (e.g. expect(locator).toBeVisible() against a
 * missing element) reports "Error: element(s) not found" as its own line, NOT as a
 * "Received:" value — confirmed against real Playwright output. A locator CAN be
 * present on a pure data/text-value mismatch too (e.g. toHaveText), so a Locator: line
 * alone does not imply the selector is broken — see categorizeFailure below for how the
 * two are told apart.
 * @param {string} errorMessage Full error message (all lines, not just the first).
 * @returns {{ locator: string|null, expected: string|null, received: string|null,
 *   notFound: boolean }}
 */
export function extractLocatorDetails(errorMessage) {
  const message = (errorMessage ?? '').replace(ANSI_RE, '');
  const locatorMatch = /^Locator:\s*(.+)$/m.exec(message);
  const expectedMatch = /^Expected:\s*(.+)$/m.exec(message);
  const receivedMatch = /^Received:\s*(.+)$/m.exec(message);
  const notFound = /Error:\s*element\(s\) not found|resolved to 0 elements/i.test(message);
  return {
    locator: locatorMatch ? locatorMatch[1].trim() : null,
    expected: expectedMatch ? expectedMatch[1].trim() : null,
    received: receivedMatch ? receivedMatch[1].trim() : null,
    notFound,
  };
}

/**
 * Suggest a root-cause category for a failed scenario, mirroring the categories already
 * documented in docs/runbooks/smoke-failure-triage.md step 6: selector-change,
 * environment-issue, data-change, ci-flakiness, or unknown. This is a heuristic, not a
 * guarantee — always presented to a human as a suggestion, never applied automatically.
 * @param {{ errorMessage?: string, attempts?: number, status?: string }} scenario
 * @returns {'selector-change'|'environment-issue'|'data-change'|'ci-flakiness'|'unknown'}
 */
export function categorizeFailure({ errorMessage = '', attempts = 1, status } = {}) {
  if (status === 'passed' && attempts > 1) return 'ci-flakiness';
  if (ENVIRONMENT_ERROR_RE.test(errorMessage)) return 'environment-issue';
  const { locator, expected, received, notFound } = extractLocatorDetails(errorMessage);
  // A Locator: line alone does not mean the selector is broken — toHaveText-style
  // data/value mismatches also report one. Only "element(s) not found" means the
  // selector itself failed to resolve.
  if (locator && notFound) return 'selector-change';
  if (expected && received) return 'data-change';
  return 'unknown';
}

/**
 * Classify a scenario as 'api' or 'functional' from its feature file path. API
 * scenarios live under features/api/ (see playwright.config.js's `api` project
 * grep); everything else (ui/global/Tag-validation/etc.) is functional. Shared by
 * send-report-email.js, sendToTeams.js (via execution-summary.js) and
 * build-report-index.js so the three notification surfaces categorize identically.
 * @param {string} file Scenario file path, as produced by parseResults.
 * @returns {'api'|'functional'}
 */
export function getScenarioCategory(file) {
  return /(^|\/)features\/api\//i.test(file ?? '') ? 'api' : 'functional';
}

/**
 * Recompute summary stats for a subset of scenarios (e.g. one category), using the
 * same fields parseResults attaches to each scenario. Used to derive per-category
 * stats without re-walking the raw results.json suites tree.
 * @param {object[]} scenarios Scenario entries as produced by parseResults.
 * @returns {object} Same shape as parseResults' `stats`.
 */
export function statsFromScenarios(scenarios) {
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  let flaky = 0;
  let durationMs = 0;
  for (const s of scenarios) {
    if (s.status === 'passed') passed++;
    else if (s.status === 'failed' || s.status === 'timedOut') failed++;
    else if (s.status === 'skipped') skipped++;
    if (s.status === 'passed' && (s.attempts ?? 0) > 1) flaky++;
    durationMs += s.durationMs ?? 0;
  }
  const mins = Math.floor(durationMs / 60000);
  const secs = Math.round((durationMs % 60000) / 1000);
  return {
    total: scenarios.length,
    passed,
    failed,
    skipped,
    flaky,
    durationMs,
    duration: `${mins}m ${secs}s`,
  };
}

/**
 * Parse a Playwright JSON report.
 * @param {object} results Parsed results.json object.
 * @returns {{ stats: object, scenarios: object[] }} Summary stats and scenario list.
 */
export function parseResults(results) {
  let total = 0;
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  let flaky = 0;
  const durationMs = results.stats?.duration ?? 0;
  const scenarios = [];

  function walkSuite(suite, file) {
    const currentFile = suite.file ?? file ?? 'Unknown';
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        total++;
        const lastResult = t.results?.[t.results.length - 1];
        const status = lastResult?.status ?? 'unknown';
        const errorMessage = lastResult?.error?.message ?? '';
        if (status === 'passed') passed++;
        else if (status === 'failed' || status === 'timedOut') failed++;
        else if (status === 'skipped') skipped++;
        // A test only counts as flaky if it eventually PASSED after one or more retries.
        // A test that failed every retry is a permanent failure, not flaky (I9).
        if (status === 'passed' && (t.results?.length ?? 0) > 1) flaky++;
        const scenarioFile = currentFile
          .replace(/.*features\//, 'features/')
          .replace(/.*tests\//, 'tests/');
        scenarios.push({
          file: scenarioFile,
          category: getScenarioCategory(scenarioFile),
          title: spec.title ?? t.title ?? 'Unnamed scenario',
          status,
          // Truncated first-line summary, kept exactly as before for backward
          // compatibility with build-report-index.js and send-report-email.js.
          error: errorMessage.split('\n')[0].slice(0, 200),
          // Additive fields for diagnose_test_failure. Existing consumers that
          // destructure only file/title/status/error are unaffected.
          errorMessage,
          errorStack: (lastResult?.error?.stack ?? '').slice(0, 2000),
          attempts: t.results?.length ?? 0,
          durationMs: lastResult?.duration ?? 0,
        });
      }
    }
    for (const child of suite.suites ?? []) walkSuite(child, currentFile);
  }

  for (const suite of results.suites ?? []) walkSuite(suite, suite.file);

  const mins = Math.floor(durationMs / 60000);
  const secs = Math.round((durationMs % 60000) / 1000);
  return {
    stats: { total, passed, failed, skipped, flaky, durationMs, duration: `${mins}m ${secs}s` },
    scenarios,
  };
}

/**
 * Derive an overall run status from stats. A run that executed nothing (everything
 * skipped or zero tests) is reported as NO TESTS RUN rather than masquerading as PASSED.
 * @param {{ total: number, passed: number, failed: number }} stats
 * @returns {{ label: string, colour: string }}
 */
export function runStatus(stats) {
  if (stats.failed > 0) return { label: 'FAILED', colour: '#cc0000' };
  if (stats.passed === 0) return { label: 'NO TESTS RUN', colour: '#e67e00' };
  return { label: 'PASSED', colour: '#007700' };
}
