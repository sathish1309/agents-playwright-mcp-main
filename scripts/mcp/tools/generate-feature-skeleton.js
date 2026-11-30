import { readFileSync } from 'fs';
import { basename } from 'path';
import { assertPathInScope, assertFileExists } from '../lib/path-guard.js';
import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import { parseScenarios, parseFeatureTitle } from '../lib/scenario-parser.js';
import { parameterise, normalise } from '../lib/step-expression.js';
import { loadStepCatalog } from '../lib/step-catalog.js';

/**
 * Generate a Feature-file skeleton and step-definition stubs from a v5.1 scenario
 * markdown file. Steps already present in the live step catalog are reused via a
 * comment instead of stubbed again; new steps get a "// TODO: implement" body.
 * New steps generated for a scenario under scenarios/ui/ (routed to steps/pages/)
 * instead delegate to a generated page-object class, matching the framework's
 * documented POM pattern (see steps/README.md) — one thin step, one page-object
 * method, both stubbed for a developer to fill in.
 * @param {{ scenarioPath: string }} options - Path to the scenario .md file, relative
 *   to the workspace root.
 * @returns {{ featureContent: string, stepStubs: string, pageObjectStubs: string,
 *   suggestedFeaturePath: string, suggestedStepsPath: string,
 *   suggestedPageObjectPath: string|null }}
 */
export async function generateFeatureSkeleton({ scenarioPath } = {}) {
  try {
    if (!scenarioPath || typeof scenarioPath !== 'string') {
      throw new MCPValidationError('scenarioPath must be a non-empty string.', ERROR_CODES.INVALID_INPUT, 'Provide a relative path to a scenario .md file (e.g. "scenarios/ui/search-bar-url-handling.md").', scenarioPath);
    }
    const resolved = assertPathInScope(scenarioPath);
    assertFileExists(resolved);
    const content = readFileSync(resolved, 'utf-8');
    const scenarios = parseScenarios(content);
    if (scenarios.length === 0) {
      return makeError(ERROR_CODES.PARSE_ERROR, 'No scenario blocks found.', 'Add at least one "## Scenario: <title>" block to the file.', scenarioPath);
    }
    const featureTitle = parseFeatureTitle(content);
    if (!featureTitle) {
      return makeError(
        ERROR_CODES.PARSE_ERROR,
        'No "# <Feature Title>" heading found.',
        'Add a "# <Feature Title>" heading before the first "## Scenario:" block ' +
          '(see .github/prompts/scenario-template.prompt.md).',
        scenarioPath
      );
    }
    const rel = scenarioPath.replace(/^scenarios[\\/]/, '');
    const suggestedFeaturePath = `features/${rel.replace(/\.md$/, '.feature')}`;
    const stepsFileName = basename(rel).replace(/\.md$/, '.steps.js');
    const isPagesRouted = rel.startsWith('ui/');
    const suggestedStepsPath = rel.startsWith('api/')
      ? `steps/api/${stepsFileName}`
      : isPagesRouted
        ? `steps/pages/${stepsFileName}`
        : `steps/${stepsFileName}`;
    assertPathInScope(suggestedFeaturePath);
    assertPathInScope(suggestedStepsPath);
    const pageClassName = `${toPascalCase(basename(rel, '.md'))}Page`;
    const { stepStubs, pageObjectStubs } = buildSteps(scenarios, { isPagesRouted, pageClassName });
    const suggestedPageObjectPath = pageObjectStubs !== ''
      ? `steps/pages/${pageClassName}.page.js`
      : null;
    return {
      featureContent: buildFeature(featureTitle, scenarios),
      stepStubs,
      pageObjectStubs,
      suggestedFeaturePath,
      suggestedStepsPath,
      suggestedPageObjectPath,
    };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}

/**
 * Render one Preconditions/Actions/Expected-Results group as Gherkin lines: the first
 * item keeps the group's keyword (Given/When/Then), every subsequent item in the same
 * group becomes "And" — idiomatic Gherkin, instead of repeating the keyword per line.
 * @param {string} keyword - 'Given', 'When', or 'Then'.
 * @param {string[]} items
 * @returns {string[]}
 */
function buildKeywordGroup(keyword, items) {
  return items.map((item, i) => `    ${i === 0 ? keyword : 'And'} ${item}`);
}

function buildFeature(featureTitle, scenarios) {
  const lines = [`Feature: ${featureTitle}\n`];
  for (const s of scenarios) {
    if (s.tags.length > 0) lines.push(`  ${s.tags.join(' ')}`);
    lines.push(`  ${s.isOutline ? 'Scenario Outline' : 'Scenario'}: ${s.title}`);
    lines.push(...buildKeywordGroup('Given', s.preconditions));
    lines.push(...buildKeywordGroup('When', s.actions));
    lines.push(...buildKeywordGroup('Then', s.expectedResults));
    if (s.isOutline) {
      lines.push('', '    Examples:');
      lines.push(`      | ${s.examplesHeaders.join(' | ')} |`);
      for (const row of s.examplesRows) lines.push(`      | ${row.join(' | ')} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * Convert a scenario file stem like "search-bar-url-handling" into PascalCase
 * ("SearchBarUrlHandling"). Underscore- or dash-delimited words are supported;
 * empty segments (leading/trailing/double delimiters) are dropped.
 * @param {string} stem
 * @returns {string}
 */
function toPascalCase(stem) {
  return stem
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/**
 * Derive a camelCase page-object method name from a step pattern: Cucumber
 * placeholders ({string}, {int}, {division}, ...) and punctuation are stripped, and
 * the remaining words are joined camelCase. Falls back to "performAction" for a
 * pattern with no remaining words. `usedNames` is mutated so repeated calls for the
 * same scenario file produce unique method names (a numeric suffix is appended on
 * collision).
 * @param {string} pattern
 * @param {Set<string>} usedNames
 * @returns {string}
 */
function toMethodName(pattern, usedNames) {
  const words = pattern
    .replace(/\{[^}]*\}/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const base = words.length === 0
    ? 'performAction'
    : words[0].toLowerCase() +
      words.slice(1).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('');
  if (!usedNames.has(base)) {
    usedNames.add(base);
    return base;
  }
  let i = 2;
  while (usedNames.has(`${base}${i}`)) i++;
  usedNames.add(`${base}${i}`);
  return `${base}${i}`;
}

/**
 * Render the companion page-object class stub for a scenario's new (non-reused)
 * page-specific steps.
 * @param {string} pageClassName
 * @param {Array<{ methodName: string, argNames: string[] }>} methods
 * @returns {string}
 */
function buildPageObject(pageClassName, methods) {
  const lines = [
    `export class ${pageClassName} {`,
    '  constructor(page) {',
    '    this.page = page;',
    '  }',
    '',
  ];
  for (const { methodName, argNames } of methods) {
    lines.push(
      `  async ${methodName}(${argNames.join(', ')}) {`,
      '    // TODO: implement using app-specific selectors here',
      '  }',
      ''
    );
  }
  lines.push('}');
  return lines.join('\n');
}

function buildSteps(scenarios, { isPagesRouted, pageClassName }) {
  // Live registry of already-defined steps (common, pages, api, ...). Reused instead of
  // a hardcoded list so reuse detection stays accurate as the step library grows.
  const { byNormalized } = loadStepCatalog();
  const isApiChain = scenarios.some((s) => s.tags.includes('@api'));
  // App-specific steps under scenarios/ui/ (routed to steps/pages/) delegate to a
  // generated page-object class instead of an inline TODO body — this keeps the
  // generator's default output aligned with the framework's documented POM pattern
  // (steps/README.md) instead of making direct page access the path of least
  // resistance. API scenarios are never page-object-backed.
  const usesPageObject = isPagesRouted && !isApiChain;
  const header = isApiChain
    ? [
        '/**',
        ' * API step definitions — generated stub.',
        ' * Chain: steps/api/fixtures.js (playwright-bdd base + apiState).',
        ' * - Destructure { request, apiState } in When steps.',
        ' * - Call apiState.set(response) to store the response.',
        ' * - Call await apiState.json() or await apiState.text() in Then steps.',
        ' * See steps/README.md for full chain documentation.',
        ' */',
        "import { Given, When, Then } from './fixtures.js';",
        '',
      ]
    : [
        '/**',
        ' * UI step definitions — generated stub.',
        ' * Chain: fixtures/index.js (consent dismissal + PII masking run automatically).',
        ' * - Destructure { page } for navigation and assertions.',
        ' * - Destructure { stabilizePage } for visual steps.',
        ' * - Destructure { makeAxeBuilder } for accessibility steps.',
        ' * - Spread ...(page._piiMaskLocators ?? []) into mask: arrays in toHaveScreenshot calls.',
        ' * See steps/README.md for full chain documentation.',
        ' */',
        "import { createBdd } from 'playwright-bdd';",
        '',
        'const { Given, When, Then } = createBdd();',
        '',
      ];
  const destructure = isApiChain ? '{ request, apiState }' : '{ page }';
  const body = [];
  const seen = new Set();
  const usedMethodNames = new Set();
  const pageObjectMethods = [];
  let usesDivision = false;

  for (const s of scenarios) {
    for (const [keyword, items] of [
      ['Given', s.preconditions],
      ['When', s.actions],
      ['Then', s.expectedResults],
    ]) {
      for (const item of items) {
        const { pattern, argNames } = parameterise(item);
        const key = normalise(pattern);
        if (seen.has(key)) continue;
        seen.add(key);
        if (pattern.includes('{division}')) usesDivision = true;
        const existing = byNormalized.get(key);
        if (existing) {
          body.push(`// Reused from ${existing.file} — no stub needed: ${keyword} ${JSON.stringify(pattern)}`, '');
          continue;
        }
        const args = argNames.length ? `, ${argNames.join(', ')}` : '';
        if (usesPageObject) {
          const methodName = toMethodName(pattern, usedMethodNames);
          body.push(
            `${keyword}(${JSON.stringify(pattern)}, async (${destructure}${args}) => {`,
            `  await new ${pageClassName}(page).${methodName}(${argNames.join(', ')});`,
            '});',
            ''
          );
          pageObjectMethods.push({ methodName, argNames });
        } else {
          body.push(
            `${keyword}(${JSON.stringify(pattern)}, async (${destructure}${args}) => {`,
            '  // TODO: implement',
            '});',
            ''
          );
        }
      }
    }
  }

  if (usesDivision) {
    header.push(
      '// Uses the {division} parameter type (registered in steps/common/parameter-types.steps.js).',
      ''
    );
  }

  if (pageObjectMethods.length > 0) {
    const createBddImportIndex = header.indexOf("import { createBdd } from 'playwright-bdd';");
    if (createBddImportIndex === -1) {
      throw new Error(
        'generate-feature-skeleton: expected the UI header to contain the createBdd import ' +
          'line before injecting the page-object import — header shape may have changed.'
      );
    }
    header.splice(
      createBddImportIndex + 1,
      0,
      `import { ${pageClassName} } from './${pageClassName}.page.js';`
    );
  }

  return {
    stepStubs: [...header, ...body].join('\n'),
    pageObjectStubs: pageObjectMethods.length > 0 ? buildPageObject(pageClassName, pageObjectMethods) : '',
  };
}
