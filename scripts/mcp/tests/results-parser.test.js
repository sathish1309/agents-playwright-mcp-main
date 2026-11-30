import { test, expect } from '@playwright/test';
import { readFileSync } from 'fs';
import { parseResults, runStatus, extractLocatorDetails, categorizeFailure } from '../../lib/results-parser.js';

const FIXTURE = JSON.parse(
  readFileSync(new URL('./fixtures/sample-failure-results.json', import.meta.url), 'utf-8')
);

const makeReport = (statuses) => ({
  stats: { duration: 1000 },
  suites: [
    {
      file: 'features/x.feature',
      specs: statuses.map((s, i) => ({
        title: `scenario ${i}`,
        tests: [{ results: [{ status: s }] }],
      })),
    },
  ],
});

test.describe('results-parser', () => {

  test('parseResults counts passed/failed/skipped', () => {
    const { stats } = parseResults(makeReport(['passed', 'failed', 'skipped', 'timedOut']));
    expect(stats.total).toBe(4);
    expect(stats.passed).toBe(1);
    expect(stats.failed).toBe(2); // failed + timedOut
    expect(stats.skipped).toBe(1);
  });

  test(
    'parseResults: flaky counts only tests that eventually passed after retries, ' +
      'not tests that failed every retry',
    () => {
      const report = {
        stats: { duration: 1000 },
        suites: [
          {
            file: 'features/y.feature',
            specs: [
              {
                title: 'eventually passes',
                tests: [{ results: [{ status: 'failed' }, { status: 'passed' }] }],
              },
              {
                title: 'fails every retry',
                tests: [{ results: [{ status: 'failed' }, { status: 'failed' }] }],
              },
            ],
          },
        ],
      };
      const { stats } = parseResults(report);
      expect(stats.flaky).toBe(1);
      expect(stats.failed).toBe(1);
      expect(stats.passed).toBe(1);
      expect(stats.total).toBe(2);
    }
  );

  test('runStatus: any failure is FAILED', () => {
    expect(runStatus(parseResults(makeReport(['passed', 'failed'])).stats).label).toBe('FAILED');
  });

  test('runStatus: all-skipped is NO TESTS RUN (not PASSED)', () => {
    expect(runStatus(parseResults(makeReport(['skipped', 'skipped'])).stats).label).toBe(
      'NO TESTS RUN'
    );
  });

  test('runStatus: zero tests is NO TESTS RUN', () => {
    expect(runStatus(parseResults({ suites: [] }).stats).label).toBe('NO TESTS RUN');
  });

  test('runStatus: at least one passed and no failures is PASSED', () => {
    expect(runStatus(parseResults(makeReport(['passed', 'skipped'])).stats).label).toBe('PASSED');
  });

  test('parseResults exposes errorMessage, errorStack, attempts, and durationMs per scenario', () => {
    const report = {
      stats: { duration: 1000 },
      suites: [
        {
          file: 'features/z.feature',
          specs: [
            {
              title: 'retries twice then fails',
              tests: [{
                results: [
                  { status: 'failed', duration: 100, error: { message: 'first attempt' } },
                  { status: 'failed', duration: 200, error: { message: 'Locator: getByRole(\'button\')\nExpected: visible\nError: element(s) not found', stack: 'Error: ...\n  at file.js:1:1' } },
                ],
              }],
            },
          ],
        },
      ],
    };
    const { scenarios } = parseResults(report);
    expect(scenarios[0].attempts).toBe(2);
    expect(scenarios[0].durationMs).toBe(200);
    expect(scenarios[0].errorMessage).toContain('Error: element(s) not found');
    expect(scenarios[0].errorStack).toContain('at file.js:1:1');
    expect(scenarios[0].error).toBe("Locator: getByRole('button')".slice(0, 200));
  });

  test('extractLocatorDetails parses real, ANSI-coded Playwright output (selector-not-found case)', () => {
    const scenario = FIXTURE.suites[0].specs[0].tests[0].results[0];
    const details = extractLocatorDetails(scenario.error.message);
    expect(details.locator).toBe("getByRole('button', { name: 'this-button-does-not-exist-anywhere' })");
    expect(details.expected).toBe('visible');
    expect(details.received).toBeNull();
    expect(details.notFound).toBe(true);
  });

  test('extractLocatorDetails strips ANSI codes from a real toHaveText data-mismatch message', () => {
    const scenario = FIXTURE.suites[2].specs[0].tests[0].results[0];
    const details = extractLocatorDetails(scenario.error.message);
    expect(details.locator).toBe("getByRole('heading')");
    expect(details.expected).toBe('"Welcome to Solventum"');
    expect(details.received).toBe('"Welcome to 3M"');
    expect(details.notFound).toBe(false);
  });

  test('extractLocatorDetails returns nulls/false when no structured lines are present', () => {
    const scenario = FIXTURE.suites[1].specs[0].tests[0].results[0];
    const details = extractLocatorDetails(scenario.error.message);
    expect(details.locator).toBeNull();
    expect(details.expected).toBeNull();
    expect(details.received).toBeNull();
    expect(details.notFound).toBe(false);
  });

  test('categorizeFailure: a Locator: line plus "element(s) not found" is selector-change (real fixture)', () => {
    const scenario = FIXTURE.suites[0].specs[0].tests[0].results[0];
    expect(categorizeFailure({ errorMessage: scenario.error.message, attempts: 1, status: scenario.status })).toBe('selector-change');
  });

  test('categorizeFailure: net:: text is environment-issue (real fixture)', () => {
    const scenario = FIXTURE.suites[1].specs[0].tests[0].results[0];
    expect(categorizeFailure({ errorMessage: scenario.error.message, attempts: 1, status: scenario.status })).toBe('environment-issue');
  });

  test('categorizeFailure: a Locator: line WITHOUT "not found" plus Expected:/Received: values is data-change, not selector-change (real fixture)', () => {
    const scenario = FIXTURE.suites[2].specs[0].tests[0].results[0];
    expect(categorizeFailure({ errorMessage: scenario.error.message, attempts: 1, status: scenario.status })).toBe('data-change');
  });

  test('categorizeFailure: no recognizable pattern is unknown', () => {
    expect(categorizeFailure({ errorMessage: 'Something unexpected happened', attempts: 1, status: 'failed' })).toBe('unknown');
  });

  test('categorizeFailure: a test that eventually passed after retries is ci-flakiness regardless of message', () => {
    expect(categorizeFailure({ errorMessage: 'Locator: getByRole(\'button\')\nError: element(s) not found', attempts: 2, status: 'passed' })).toBe('ci-flakiness');
  });
});
