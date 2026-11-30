/**
 * server.js — solventum-framework MCP server stdio entrypoint.
 * Spawned by Copilot via .vscode/mcp.json.
 *
 * To test manually: npm run mcp:inspect
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

import { ERROR_CODES, makeError } from './lib/errors.js';
import { lintScenario } from './tools/lint-scenario.js';
import { validateEnvironment } from './tools/validate-environment.js';
import { lookupDivision } from './tools/lookup-division.js';
import { lookupTestData } from './tools/lookup-test-data.js';
import { summariseResultsJson } from './tools/summarise-results-json.js';
import { diagnoseTestFailure } from './tools/diagnose-test-failure.js';
import { scanPiiPatterns } from './tools/scan-pii-patterns.js';
import { generateFeatureSkeleton } from './tools/generate-feature-skeleton.js';
import { suggestScenarioTemplate } from './tools/suggest-scenario-template.js';
import { checkBaselineOrigin } from './tools/check-baseline-origin.js';
import { checkSecuritiConsent } from './tools/check-securiti-consent.js';
import { diffScenariosVsFeatures } from './tools/diff-scenarios-vs-features.js';
import { findDuplicateScenarios } from './tools/find-duplicate-scenarios.js';
import { matchScenarioSteps } from './tools/match-scenario-steps.js';

const server = new McpServer({ name: 'solventum-framework', version: '6.0.0' });

const wrap = (fn) => async (input) => {
  try {
    return { content: [{ type: 'text', text: JSON.stringify(await fn(input), null, 2) }] };
  } catch (err) {
    // Tools are expected to return error objects rather than throw; this is a last-resort
    // safety net that still emits the standard { error, code, advice, attempted } shape.
    return {
      content: [
        { type: 'text', text: JSON.stringify(makeError(ERROR_CODES.UNHANDLED_ERROR, err.message)) },
      ],
    };
  }
};

server.tool('lint_scenario',
  'Validate scenario Markdown files against the v5.1 structured template.',
  {
    path: z.string().default('scenarios').describe('File or directory relative to workspace root'),
  },
  wrap(lintScenario));

server.tool('validate_environment',
  'Check whether a TEST_ENV value is valid and return its configuration. Optionally ' +
    'pass a site key to resolve the site-specific baseUrl.',
  {
    env: z.string().describe('Environment name: prod-public, dev, qa, or stage'),
    site: z.string().optional().describe(
      'Site key (e.g. "solventum", "littmann", "adobe-learning"). Defaults to solventum '
      + 'when omitted.'
    ),
  },
  wrap(validateEnvironment));

server.tool('lookup_division',
  'Look up a Solventum division by key or nav label.',
  { key: z.string().optional(), navLabel: z.string().optional() },
  wrap(lookupDivision));

server.tool('lookup_test_data',
  'Return test data from fixtures/test-data/ by category.',
  {
    category: z.enum([
      'skus', 'search-terms', 'navigation', 'divisions', 'environments', 'sites', 'littmann-urls',
    ]),
    env: z.string().optional(),
  },
  wrap(lookupTestData));

server.tool('summarise_results_json',
  'Summarise a Playwright results.json into stats and scenario list.',
  { path: z.string().default('playwright-report/results.json') },
  wrap(summariseResultsJson));

server.tool('diagnose_test_failure',
  'Return a categorized, detailed diagnosis (root-cause category, extracted locator ' +
    'detail, full error text, matching runbook section) for one or more failed/timed-out ' +
    'scenarios in a Playwright results.json. For selector-change diagnoses, also locates ' +
    'candidate step-definition and feature-invocation lines. Suggest-only — never writes ' +
    'files, applies a fix, or invents a replacement locator.',
  {
    path: z.string().default('playwright-report/results.json'),
    scenario: z.string().optional().describe('Case-insensitive substring filter on scenario title'),
    file: z.string().optional().describe(
      'Case-insensitive substring filter on feature/spec file path'
    ),
  },
  wrap(diagnoseTestFailure));

server.tool('scan_pii_patterns',
  'Scan text or a file for PII pattern matches.',
  { text: z.string().optional(), path: z.string().optional() },
  wrap(scanPiiPatterns));

server.tool('generate_feature_skeleton',
  'Generate a .feature file and step stubs from a v5.1 scenario file. Returns content only ' +
    '— does not write files.',
  { scenarioPath: z.string() },
  wrap(generateFeatureSkeleton));

server.tool('suggest_scenario_template',
  'Return a filled-in v5.1 scenario Markdown template ready to edit.',
  {
    topic: z.string(),
    tags: z.array(z.string()).optional(),
    env: z.string().default('stage'),
    site: z.string().optional().describe(
      'Site key (e.g. "solventum", "littmann"). Omit for default Solventum. Adds **Site:** ' +
        'field to the template.'
    ),
  },
  wrap(suggestScenarioTemplate));

server.tool('check_baseline_origin',
  'Check whether staged PNG baselines were generated outside Docker.',
  {},
  wrap(checkBaselineOrigin));

server.tool('check_securiti_consent',
  'Scan files for OneTrust selector regressions (v5.1 Securiti.ai migration).',
  { path: z.string().default('') },
  wrap(checkSecuritiConsent));

server.tool('diff_scenarios_vs_features',
  'List scenario files with no matching feature file, and vice versa.',
  {},
  wrap(diffScenariosVsFeatures));

server.tool('find_duplicate_scenarios',
  'Find pairs of scenarios whose Actions + Expected Results overlap above a similarity threshold ' +
    '— likely duplicates.',
  {
    path: z.string().default('scenarios').describe('File or directory relative to workspace root'),
    threshold: z.number().gt(0).max(1).default(0.8)
      .describe('Jaccard similarity cutoff; lower catches looser overlaps'),
  },
  wrap(findDuplicateScenarios));

server.tool('match_scenario_steps',
  'Classify a scenario\'s lines against the live step catalog as reused / near-match ' +
    '(reuse an existing step) / new — run when drafting a scenario so wording reuses ' +
    'existing steps instead of creating duplicates. The response includes an advice ' +
    'field with routing guidance (reuse steps/common/* or add a steps/pages/*.page.js ' +
    'page object) whenever genuinely new steps are found.',
  {
    scenarioPath: z.string().describe('Path to a scenario .md file, relative to workspace root'),
    threshold: z.number().gt(0).max(1).default(0.6)
      .describe('Jaccard cutoff for flagging a near-match against an existing step'),
  },
  wrap(matchScenarioSteps));

const transport = new StdioServerTransport();
await server.connect(transport);
