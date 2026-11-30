import fs from 'node:fs';
import { getScenarioCategory } from './lib/results-parser.js';

const results = JSON.parse(fs.readFileSync('playwright-report/results.json', 'utf-8'));
const rows = [];

const SITE_DISPLAY_BY_KEY = {
  techno: 'demowebshop.tricentis.com',
  littmann: 'Littmann.com',
  littman: 'Littmann.com',
  'adobe-learning': 'Adobe Learning',
};

const ENV_DISPLAY_BY_KEY = {
  qa: 'QA',
  stage: 'Stage',
  'prod-public': 'Prod',
  prod: 'Prod',
  production: 'Prod',
  dev: 'Dev',
};

function flattenSteps(steps = [], acc = []) {
  for (const s of steps) {
    acc.push(s);
    flattenSteps(s.steps, acc);
  }
  return acc;
}

function isExampleTitle(value) {
  return typeof value === 'string' && /^Example #\d+/i.test(value.trim());
}

function isNonScenarioSuiteTitle(value) {
  if (typeof value !== 'string') return true;
  const v = value.trim();
  return v.length === 0 || v === 'Generated from scenario file' || /\.feature\.spec\.js$/i.test(v);
}

function getScenarioName(spec, suiteTitle, ancestors) {
  if (typeof suiteTitle === 'string' && !isNonScenarioSuiteTitle(suiteTitle)
    && !isExampleTitle(suiteTitle)) {
    return suiteTitle;
  }

  for (let i = ancestors.length - 1; i >= 0; i -= 1) {
    const candidate = ancestors[i];
    if (!isNonScenarioSuiteTitle(candidate) && !isExampleTitle(candidate)) {
      return candidate;
    }
  }

  if (typeof spec?.title === 'string' && !isExampleTitle(spec.title)) return spec.title;
  if (typeof spec?.title === 'string') return spec.title;
  return 'Unnamed scenario';
}

function toSiteDisplay(siteKey) {
  if (!siteKey || typeof siteKey !== 'string') return null;
  const normalized = siteKey.trim().toLowerCase();
  return SITE_DISPLAY_BY_KEY[normalized] ?? null;
}

function toEnvironmentDisplay(envKey) {
  if (!envKey || typeof envKey !== 'string') return null;
  const normalized = envKey.trim().toLowerCase();
  return ENV_DISPLAY_BY_KEY[normalized] ?? null;
}

function inferSiteFromStepTitles(stepTitles) {
  for (const title of stepTitles) {
    const direct = /navigate to the\s+([a-z-]+)\s+homepage/i.exec(title);
    if (direct) {
      const mapped = toSiteDisplay(direct[1]);
      if (mapped) return mapped;
    }
  }

  const joined = stepTitles.join(' ').toLowerCase();
  if (joined.includes('littmann') || joined.includes('littman')) return 'Littmann.com';
  if (joined.includes('techno')) return 'demowebshop.tricentis.com';
  if (joined.includes('adobe-learning') || joined.includes('adobe learning'))
    return 'Adobe Learning';

  return null;
}

function inferEnvironmentFromStepTitles(stepTitles) {
  for (const title of stepTitles) {
    const direct = /\bin\s+(qa|stage|prod|production|dev)\b/i.exec(title);
    if (direct) {
      const mapped = toEnvironmentDisplay(direct[1]);
      if (mapped) return mapped;
    }
  }

  const joined = stepTitles.join(' ').toLowerCase();
  if (joined.includes(' qa')) return 'QA';
  if (joined.includes(' stage')) return 'Stage';
  if (joined.includes(' production') || joined.includes(' prod')) return 'Prod';
  if (joined.includes(' dev')) return 'Dev';

  return null;
}

function getSiteName({ test, lastResult }) {
  const envSite = toSiteDisplay(process.env.SITE);
  if (envSite) return envSite;

  const allSteps = flattenSteps(lastResult?.steps ?? []);
  const stepTitles = allSteps.map((s) => s.title).filter((v) => typeof v === 'string'
  && v.trim().length > 0);
  const fromSteps = inferSiteFromStepTitles(stepTitles);
  if (fromSteps) return fromSteps;

  const annotationsText = (test?.annotations ?? [])
    .map((a) => `${a?.type ?? ''} ${a?.description ?? ''}`.trim())
    .join(' ')
    .toLowerCase();
  if (annotationsText.includes('littmann') || annotationsText.includes('littman'))
    return 'Littmann.com';
  if (annotationsText.includes('techno')) return 'demowebshop.tricentis.com';

  return 'Unknown Site';
}

function getEnvironmentName({ test, lastResult }) {
  const envFromVar = toEnvironmentDisplay(process.env.TEST_ENV);
  if (envFromVar) return envFromVar;

  const allSteps = flattenSteps(lastResult?.steps ?? []);
  const stepTitles = allSteps.map((s) => s.title).filter((v) => typeof v === 'string'
  && v.trim().length > 0);
  const fromSteps = inferEnvironmentFromStepTitles(stepTitles);
  if (fromSteps) return fromSteps;

  const annotationsText = (test?.annotations ?? [])
    .map((a) => `${a?.type ?? ''} ${a?.description ?? ''}`.trim())
    .join(' ')
    .toLowerCase();
  if (annotationsText.includes(' qa')) return 'QA';
  if (annotationsText.includes(' stage')) return 'Stage';
  if (annotationsText.includes(' production') || annotationsText.includes(' prod')) return 'Prod';
  if (annotationsText.includes(' dev')) return 'Dev';

  return 'Unknown Env';
}

function walkSuite(suite, ancestors = [], file) {
  const nextAncestors = [...ancestors, suite.title];
  const currentFile = suite.file ?? file ?? 'Unknown';

  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      const last = test.results?.[test.results.length - 1];
      const allSteps = flattenSteps(last?.steps ?? []);

      const bddSteps = allSteps.filter((s) => /^(Given|When|Then|And|But)\b/.test(s.title));

      const passedSteps = bddSteps.filter((s) => !s.error).length;
      const failedSteps = bddSteps.filter((s) => !!s.error).length;

      rows.push({
        Scenario: getScenarioName(spec, suite.title, ancestors),
        Category: getScenarioCategory(currentFile) === 'api' ? 'API' : 'Functional',
        Site: getSiteName({ test, lastResult: last }),
        Environment: getEnvironmentName({ test, lastResult: last }),
        'Total Steps': bddSteps.length,
        'Passed Steps': passedSteps,
        'Failed Steps': failedSteps,
      });
    }
  }

  for (const child of suite.suites ?? []) walkSuite(child, nextAncestors, currentFile);
}

for (const suite of results.suites ?? []) walkSuite(suite, [], suite.file);

console.table(rows);
fs.writeFileSync('playwright-report/scenario-summary.json', JSON.stringify(rows, null, 2));
