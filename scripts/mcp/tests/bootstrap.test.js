import { test, expect } from '@playwright/test';
import { spawn } from 'child_process';
import { join } from 'path';
import { pathToFileURL } from 'url';
import { workspaceRoot } from '../lib/path-guard.js';

const SERVER_PATH = join(workspaceRoot, 'scripts/mcp/server.js');

const EXPECTED_TOOLS = [
  'lint_scenario', 'validate_environment',
  'lookup_division', 'lookup_test_data', 'scan_pii_patterns',
  'summarise_results_json', 'diagnose_test_failure', 'generate_feature_skeleton', 'suggest_scenario_template',
  'check_baseline_origin', 'check_securiti_consent', 'diff_scenarios_vs_features',
  'find_duplicate_scenarios', 'match_scenario_steps',
];

/**
 * Parse the last JSON-RPC frame from the server's stdout. StdioServerTransport emits
 * newline-delimited JSON, so each non-empty line is a complete message. Parsing per line
 * is robust to braces appearing inside string values (unlike brace-counting).
 */
function parseLastJson(output) {
  const frames = [];
  for (const line of output.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      frames.push(JSON.parse(trimmed));
    } catch {
      // skip non-JSON lines (e.g. diagnostics)
    }
  }
  return frames[frames.length - 1] ?? null;
}

async function mcpRequest(method, params = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn('node', [SERVER_PATH], { stdio: ['pipe', 'pipe', 'inherit'] });
    let output = '';
    proc.stdout.on('data', (d) => { output += d.toString(); });
    proc.on('close', () => {
      try {
        const parsed = parseLastJson(output);
        resolve(parsed ?? {});
      } catch {
        resolve({});
      }
    });
    proc.on('error', reject);
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) + '\n');
    proc.stdin.end();
  });
}

test.describe('MCP Server Bootstrap', () => {

  test('server boots and lists all 14 tools', async () => {
    const response = await mcpRequest('tools/list');
    const toolNames = response.result.tools.map((t) => t.name);
    for (const expected of EXPECTED_TOOLS) {
      expect(toolNames, `Missing tool: ${expected}`).toContain(expected);
    }
    expect(toolNames).toHaveLength(EXPECTED_TOOLS.length);
  });

  test('diagnose_test_failure returns diagnoses for the fixture, including stepDefinitions for selector-change', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'diagnose_test_failure',
      arguments: { path: 'scripts/mcp/tests/fixtures/sample-failure-results.json' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.diagnoses.length).toBe(3);
    const selectorDiagnosis = parsed.diagnoses.find((d) => d.category === 'selector-change');
    expect(Array.isArray(selectorDiagnosis.stepDefinitions)).toBe(true);
  });

  test('validate_environment returns valid config for prod-public', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'validate_environment',
      arguments: { env: 'prod-public' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.valid).toBe(true);
    expect(parsed.config.baseUrl).toContain('solventum.com');
  });

  test('lookup_division returns Medical division for key=medical', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'lookup_division',
      arguments: { key: 'medical' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.division.key).toBe('medical');
  });

  test('suggest_scenario_template includes the topic in output', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'suggest_scenario_template',
      arguments: { topic: 'search returns results' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.template).toContain('search returns results');
  });

  test('lint_scenario returns scenarioCount for scenarios directory', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'lint_scenario',
      arguments: { path: 'scenarios' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(typeof parsed.scenarioCount).toBe('number');
  });

  test('scan_pii_patterns returns clean=true for safe text', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'scan_pii_patterns',
      arguments: { text: 'navigate to homepage' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.clean).toBe(true);
  });

  test('diff_scenarios_vs_features returns expected shape', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'diff_scenarios_vs_features',
      arguments: {},
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(Array.isArray(parsed.orphanScenarios)).toBe(true);
    expect(Array.isArray(parsed.orphanFeatures)).toBe(true);
  });

  test('check_baseline_origin returns expected shape', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'check_baseline_origin',
      arguments: {},
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(Array.isArray(parsed.stagedBaselines)).toBe(true);
    expect(typeof parsed.advice).toBe('string');
  });

  test(
    'find_duplicate_scenarios: threshold=0 is rejected at the MCP schema layer, not the tool layer',
    async () => {
      const response = await mcpRequest('tools/call', {
        name: 'find_duplicate_scenarios',
        arguments: { threshold: 0 },
      });
      expect(response.result.isError).toBe(true);
      expect(response.result.content[0].text).toContain(
        'Invalid arguments for tool find_duplicate_scenarios'
      );
    }
  );

  test(
    'match_scenario_steps: threshold=0 is rejected at the MCP schema layer, not the tool layer',
    async () => {
      const response = await mcpRequest('tools/call', {
        name: 'match_scenario_steps',
        arguments: { scenarioPath: 'scenarios/does-not-matter.md', threshold: 0 },
      });
      expect(response.result.isError).toBe(true);
      expect(response.result.content[0].text).toContain(
        'Invalid arguments for tool match_scenario_steps'
      );
    }
  );

  test('suggest_scenario_template accepts dev env and adds auth tags', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'suggest_scenario_template',
      arguments: { topic: 'check product page on dev', env: 'dev' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.template).toContain('check product page on dev');
    expect(parsed.template).toContain('@requires-auth');
    expect(parsed.template).toContain('dev');
  });

  test('suggest_scenario_template includes Site field when site param provided', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'suggest_scenario_template',
      arguments: { topic: 'check littmann homepage', site: 'littmann' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.template).toContain('**Site:** littmann');
  });

  test('validate_environment returns littmann baseUrl when site=littmann', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'validate_environment',
      arguments: { env: 'prod-public', site: 'littmann' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.valid).toBe(true);
    expect(parsed.config.baseUrl).toContain('littmann.com');
  });

  test('validate_environment returns error for unknown site', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'validate_environment',
      arguments: { env: 'prod-public', site: 'unknown-brand' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.valid).toBe(false);
    expect(parsed.advice).toContain('Unknown site');
  });

  test('validate_environment accepts dev env', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'validate_environment',
      arguments: { env: 'dev' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.valid).toBe(true);
    expect(parsed.config.requiresAuth).toBe(true);
  });

  test('lookup_test_data returns VALID_SITES for category=sites', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'lookup_test_data',
      arguments: { category: 'sites' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.data.VALID_SITES).toContain('solventum');
    expect(parsed.data.VALID_SITES).toContain('littmann');
    expect(parsed.data.VALID_SITES).toContain('adobe-learning');
  });

  test('lookup_test_data returns LITTMANN_PAGE_LABELS for category=littmann-urls', async () => {
    const response = await mcpRequest('tools/call', {
      name: 'lookup_test_data',
      arguments: { category: 'littmann-urls' },
    });
    const parsed = JSON.parse(response.result.content[0].text);
    expect(parsed.data.LITTMANN_PAGE_LABELS).toHaveProperty('Home');
    expect(parsed.data.LITTMANN_PAGE_LABELS).toHaveProperty('Hear the Difference');
  });
});

test.describe('sites.js', () => {
  const sitesUrl = pathToFileURL(`${workspaceRoot}/fixtures/test-data/sites.js`).href;

  test('VALID_SITES includes solventum, littmann, adobe-learning', async () => {
    const mod = await import(sitesUrl);
    expect(mod.VALID_SITES).toContain('solventum');
    expect(mod.VALID_SITES).toContain('littmann');
    expect(mod.VALID_SITES).toContain('adobe-learning');
  });

  test('getSiteEnv returns correct config for solventum prod-public', async () => {
    const mod = await import(sitesUrl);
    const result = mod.getSiteEnv('solventum', 'prod-public');
    expect(result.baseUrl).toBe('https://www.solventum.com');
    expect(result.requiresAuth).toBe(false);
  });

  test('getSiteEnv returns correct baseUrl for littmann qa', async () => {
    const mod = await import(sitesUrl);
    const result = mod.getSiteEnv('littmann', 'qa');
    expect(result.baseUrl).toContain('qa');
    expect(result.baseUrl).toContain('littmann');
    expect(result.requiresAuth).toBe(true);
  });

  test('getSiteEnv resolves dev tier for solventum and littmann', async () => {
    const mod = await import(sitesUrl);
    expect(mod.getSiteEnv('solventum', 'dev').baseUrl).toContain('dev.solventum.com');
    expect(mod.getSiteEnv('littmann', 'dev').baseUrl).toContain('dev.littmann.com');
  });

  test('getSiteEnv falls back to wildcard for single-URL sites', async () => {
    const mod = await import(sitesUrl);
    const result = mod.getSiteEnv('adobe-learning', 'qa');
    expect(result.baseUrl).toContain('learning.solventum.com');
  });

  test('getSiteEnv throws clearly for unknown site', async () => {
    const mod = await import(sitesUrl);
    expect(() => mod.getSiteEnv('unknown-brand', 'prod-public')).toThrow(/Unknown SITE/);
  });

  test('getSiteEnv throws clearly for unknown env', async () => {
    const mod = await import(sitesUrl);
    expect(() => mod.getSiteEnv('solventum', 'nope')).toThrow(/Unknown TEST_ENV/);
  });

  test('SITE_NAME defaults to solventum', async () => {
    const mod = await import(sitesUrl);
    expect(mod.SITE_NAME).toBe('solventum');
  });

  test('MULTI_ENV_SITES excludes wildcard-only sites', async () => {
    const mod = await import(sitesUrl);
    expect(mod.MULTI_ENV_SITES).toContain('solventum');
    expect(mod.MULTI_ENV_SITES).toContain('littmann');
    expect(mod.MULTI_ENV_SITES).not.toContain('adobe-learning');
  });
});

test.describe('littmann-urls.js', () => {
  test('every label in LITTMANN_PAGE_LABELS resolves to its own path', async () => {
    const mod = await import(pathToFileURL(`${workspaceRoot}/fixtures/test-data/littmann-urls.js`).href);
    for (const [label, path] of Object.entries(mod.LITTMANN_PAGE_LABELS)) {
      expect(mod.resolveLittmannPageUrl(label)).toBe(path);
    }
  });

  test('an unknown label throws a clear error naming the fixture file to fix', async () => {
    const mod = await import(pathToFileURL(`${workspaceRoot}/fixtures/test-data/littmann-urls.js`).href);
    expect(() => mod.resolveLittmannPageUrl('Nonexistent')).toThrow(/Unknown Littmann page label/);
    expect(() => mod.resolveLittmannPageUrl('Nonexistent')).toThrow(
      /fixtures\/test-data\/littmann-urls\.js/
    );
  });

  test(
    'a label matching an Object.prototype property name is not found (no prototype-pollution leak)',
    async () => {
      const mod = await import(pathToFileURL(`${workspaceRoot}/fixtures/test-data/littmann-urls.js`).href);
      for (const hostileLabel of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
        expect(() => mod.resolveLittmannPageUrl(hostileLabel)).toThrow(/Unknown Littmann page label/);
      }
    }
  );
});
