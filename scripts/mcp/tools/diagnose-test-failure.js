import { readFileSync } from 'fs';
import { assertPathInScope, assertFileExists, assertFileSize } from '../lib/path-guard.js';
import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import {
  parseResults, extractLocatorDetails, categorizeFailure,
} from '../../lib/results-parser.js';
import {
  parseLocatorForSearch, locateStepDefinitions, locateFeatureInvocations,
} from '../lib/locate-locator-definitions.js';

const RUNBOOK_BY_CATEGORY = {
  'selector-change': 'docs/runbooks/smoke-failure-triage.md (step 6: "Selector change")',
  'environment-issue': 'docs/runbooks/smoke-failure-triage.md (step 6: "Environment issue")',
  'data-change': 'docs/runbooks/smoke-failure-triage.md (step 6: "Data change")',
  'ci-flakiness': 'docs/runbooks/smoke-failure-triage.md (step 6: "CI flakiness")',
  unknown:
    'docs/runbooks/smoke-failure-triage.md (step 6) — no automatic pattern matched; '
    + 'manual review needed',
};

/**
 * Return a categorized, detailed diagnosis for one or more failed/timed-out scenarios in
 * a Playwright results.json. Suggest-only: never writes files, never applies a fix, never
 * invents a replacement locator — returns text for a human (or an agent relaying to a
 * human) to act on. Implements the "Show me the full error for <scenario name>"
 * follow-up documented in .github/prompts/ci-triage.prompt.md. For selector-change
 * diagnoses, also locates (does not invent) candidate step-definition and
 * feature-invocation lines for the failing locator.
 * @param {{ path?: string, scenario?: string, file?: string }} options
 *   path - Path to results.json, relative to the workspace root. Default:
 *     "playwright-report/results.json".
 *   scenario - Optional case-insensitive substring filter on scenario title.
 *   file - Optional case-insensitive substring filter on feature/spec file path.
 * @returns {{ diagnoses: object[] }}
 */
export async function diagnoseTestFailure({ path, scenario, file } = {}) {
  try {
    if (path === null || typeof path === 'number') {
      throw new MCPValidationError(
        'path must be a non-empty string.',
        ERROR_CODES.INVALID_INPUT,
        'Provide a relative path to results.json (default: "playwright-report/results.json").',
        path
      );
    }
    const resolvedInputPath = path ?? 'playwright-report/results.json';
    if (typeof resolvedInputPath !== 'string' || resolvedInputPath.trim() === '') {
      throw new MCPValidationError(
        'path must be a non-empty string.',
        ERROR_CODES.INVALID_INPUT,
        'Provide a relative path to results.json (default: "playwright-report/results.json").',
        path
      );
    }
    const resolved = assertPathInScope(resolvedInputPath);
    assertFileExists(resolved);
    assertFileSize(resolved);
    let results;
    try {
      results = JSON.parse(readFileSync(resolved, 'utf-8'));
    } catch {
      throw new MCPValidationError(
        'results.json could not be parsed as JSON.',
        ERROR_CODES.INVALID_JSON,
        'Ensure the file is a valid Playwright JSON report.',
        path
      );
    }
    if (!results.suites && !results.stats) {
      throw new MCPValidationError(
        'Does not look like a Playwright report.',
        ERROR_CODES.INVALID_JSON,
        'Expected .suites array or .stats object.',
        path
      );
    }

    const { scenarios } = parseResults(results);
    const failures = scenarios.filter((s) => s.status === 'failed' || s.status === 'timedOut');
    const filtered = failures.filter((s) => {
      const matchesScenario = !scenario || s.title.toLowerCase().includes(scenario.toLowerCase());
      const matchesFile = !file || s.file.toLowerCase().includes(file.toLowerCase());
      return matchesScenario && matchesFile;
    });

    const diagnoses = filtered.map((s) => {
      const category = categorizeFailure(s);
      const { locator, expected, received } = extractLocatorDetails(s.errorMessage);
      // Locate WHERE the locator is defined/invoked — never invent a replacement.
      // Only attempted for selector-change, where a broken locator is the actual
      // root cause; other categories leave both fields null (lookup not attempted).
      let stepDefinitions = null;
      let featureInvocations = null;
      if (category === 'selector-change' && locator) {
        const parsed = parseLocatorForSearch(locator);
        stepDefinitions = locateStepDefinitions(parsed);
        featureInvocations = locateFeatureInvocations(parsed.accessibleName);
      }
      return {
        file: s.file,
        title: s.title,
        status: s.status,
        attempts: s.attempts,
        durationMs: s.durationMs,
        errorMessage: s.errorMessage,
        errorStack: s.errorStack,
        locator,
        expected,
        received,
        category,
        runbook: RUNBOOK_BY_CATEGORY[category],
        stepDefinitions,
        featureInvocations,
      };
    });

    return { diagnoses };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}
