import fs from 'node:fs';
import https from 'node:https';
import tls from 'node:tls';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import axios from 'axios';
import dotenv from 'dotenv';
import { sanitizeUrl } from './lib/url-safety.js';

dotenv.config();

const webhookUrl = process.env.TEAMS_WEBHOOK_URL?.trim();
if (!webhookUrl) {
  console.error('TEAMS_WEBHOOK_URL is not configured. Set it in your shell or .env file.');
  process.exit(1);
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const summaryPath = resolve(__dirname, '..', 'playwright-report', 'scenario-summary.json');

if (!fs.existsSync(summaryPath)) {
  console.error(`Summary file not found: ${summaryPath}`);
  console.error('Run: node scripts/execution-summary.js');
  process.exit(1);
}

let summaryData;
try {
  summaryData = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
} catch (error) {
  console.error(`Failed to read/parse summary file: ${summaryPath}`);
  console.error(error.message);
  process.exit(1);
}

const caCertPathRaw = process.env.TEAMS_CA_CERT_PATH?.trim();
let httpsAgent;
if (caCertPathRaw) {
  const caCertPath = resolve(caCertPathRaw);
  if (!fs.existsSync(caCertPath)) {
    console.warn(`TEAMS_CA_CERT_PATH does not exist: ${caCertPath}. Using system CA only.`);
  } else {
    try {
      const customCa = fs.readFileSync(caCertPath, 'utf8').trim();
      const ca = customCa ? [...tls.rootCertificates, customCa] : tls.rootCertificates;
      httpsAgent = new https.Agent({ ca, rejectUnauthorized: true });
      console.log(`Using system CA + custom CA certificate from: ${caCertPath}`);
    } catch (error) {
      console.warn(`Failed to read TEAMS_CA_CERT_PATH file: ${caCertPath}. Using system CA only.`);
      console.warn(error.message);
    }
  }
}

const totalSteps = summaryData.reduce((sum, item) => sum + (item['Total Steps'] ?? 0), 0);
const totalPassed = summaryData.reduce((sum, item) => sum + (item['Passed Steps'] ?? 0), 0);
const totalFailed = summaryData.reduce((sum, item) => sum + (item['Failed Steps'] ?? 0), 0);
const skippedStepsFromData = summaryData.reduce(
  (sum, item) => sum + (item['Skipped Steps'] ?? 0),
  0,
);
const totalSkipped = skippedStepsFromData > 0
  ? skippedStepsFromData
  : Math.max(totalSteps - totalPassed - totalFailed, 0);
const overallStatus = totalFailed > 0 ? 'FAILED' : 'PASSED';
const suiteName = process.env.REPORT_SUITE_NAME?.trim() || 'Playwright Tests';

function scenarioStats(rows) {
  const total = rows.length;
  const passed = rows.filter((row) => Number(row['Failed Steps'] ?? 0) === 0
    && Number(row['Total Steps'] ?? 0) > 0).length;
  const failed = rows.filter((row) => Number(row['Failed Steps'] ?? 0) > 0).length;
  const skipped = rows.filter((row) => Number(row['Total Steps'] ?? 0) === 0
    && Number(row['Passed Steps'] ?? 0) === 0
    && Number(row['Failed Steps'] ?? 0) === 0).length;
  return { total, passed, failed, skipped };
}

const {
  total: totalScenarios, passed: scenarioPassed, failed: scenarioFailed, skipped: scenarioSkipped,
} = scenarioStats(summaryData);

// A run only mixes categories when it's a combined regression/smoke job (functional +
// API in one scenario-summary.json) — a pure API Tests or Visual Regression run has
// only one category, so the per-category breakdown rows below are skipped for those.
const functionalRows = summaryData.filter((row) => row.Category !== 'API');
const apiRows = summaryData.filter((row) => row.Category === 'API');
const hasBothCategories = functionalRows.length > 0 && apiRows.length > 0;

const TABLE_WIDTH = {
  label: '2',
  metric: '1',
};

function percent(passed, total) {
  if (!total) return '0.0%';
  return `${((passed / total) * 100).toFixed(1)}%`;
}

function txt(text, options = {}) {
  return {
    type: 'TextBlock',
    text: String(text ?? ''),
    wrap: options.wrap ?? false,
    weight: options.weight,
    color: options.color,
    horizontalAlignment: options.align,
    size: options.size,
    isSubtle: options.isSubtle,
    maxLines: options.maxLines,
  };
}

function cell(width, content) {
  return { type: 'Column', width, items: [content] };
}

function wrapCard(body) {
  return {
    type: 'AdaptiveCard',
    $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
    version: '1.4',
    msteams: { width: 'Full' },
    body,
  };
}

function buildTableRow(columns, isHeader = false) {
  return {
    type: 'Container',
    separator: !isHeader,
    style: isHeader ? 'emphasis' : undefined,
    items: [{ type: 'ColumnSet', columns }],
  };
}

function buildSummaryRow(row) {
  return buildTableRow([
    cell(TABLE_WIDTH.label, txt(row.type, { weight: 'Bolder', wrap: true })),
    cell(TABLE_WIDTH.metric, txt(row.total, { align: 'Center' })),
    cell(TABLE_WIDTH.metric, txt(row.passed, {
      align: 'Center',
      weight: 'Bolder',
      color: 'Good',
    })),
    cell(TABLE_WIDTH.metric, txt(row.failed, {
      align: 'Center',
      weight: 'Bolder',
      color: row.failed > 0 ? 'Attention' : 'Default',
    })),
    cell(TABLE_WIDTH.metric, txt(row.skipped, { align: 'Center' })),
    cell(TABLE_WIDTH.metric, txt(row.passPct, { align: 'Center', weight: 'Bolder' })),
  ]);
}

function buildSummaryTable() {
  const header = [
    cell(TABLE_WIDTH.label, txt('Test Scenario / Steps', { weight: 'Bolder', wrap: true })),
    cell(TABLE_WIDTH.metric, txt('Total', {
      weight: 'Bolder',
      align: 'Center',
      wrap: true,
    })),
    cell(TABLE_WIDTH.metric, txt('Passed', {
      weight: 'Bolder',
      align: 'Center',
      wrap: true,
    })),
    cell(TABLE_WIDTH.metric, txt('Failed', {
      weight: 'Bolder',
      align: 'Center',
      wrap: true,
    })),
    cell(TABLE_WIDTH.metric, txt('Skipped', {
      weight: 'Bolder',
      align: 'Center',
      wrap: true,
    })),
    cell(TABLE_WIDTH.metric, txt('Pass %', {
      weight: 'Bolder',
      align: 'Center',
      wrap: true,
    })),
  ];

  const rows = [
    {
      type: 'Test Scenario',
      total: totalScenarios,
      passed: scenarioPassed,
      failed: scenarioFailed,
      skipped: scenarioSkipped,
      passPct: percent(scenarioPassed, totalScenarios),
    },
    ...(hasBothCategories ? [functionalRows, apiRows].map((subset, i) => {
      const s = scenarioStats(subset);
      return {
        type: i === 0 ? 'Functional Scenarios' : 'API Scenarios',
        total: s.total,
        passed: s.passed,
        failed: s.failed,
        skipped: s.skipped,
        passPct: percent(s.passed, s.total),
      };
    }) : []),
    {
      type: 'Test Steps',
      total: totalSteps,
      passed: totalPassed,
      failed: totalFailed,
      skipped: totalSkipped,
      passPct: percent(totalPassed, totalSteps),
    },
  ];

  return {
    type: 'Container',
    separator: true,
    items: [
      buildTableRow(header, true),
      ...rows.map((row) => buildSummaryRow(row)),
    ],
  };
}

function buildReportLinks() {
  const runUrl = sanitizeUrl(process.env.REPORT_RUN_URL);
  const pagesUrl = sanitizeUrl(process.env.PAGES_URL);
  const browserstackPublicUrls = (process.env.BROWSERSTACK_PUBLIC_URLS ?? '')
    .split(/[\n,]/)
    .map((url) => sanitizeUrl(url.trim()))
    .filter(Boolean);
  if (!runUrl && !pagesUrl && browserstackPublicUrls.length === 0) {
    return [];
  }

  const links = [];
  if (runUrl) links.push(`[View CI Run](${runUrl})`);
  if (pagesUrl) links.push(`[View Playwright HTML Report](${pagesUrl})`);
  browserstackPublicUrls.forEach((url, index) => {
    const label = browserstackPublicUrls.length > 1
      ? `View BrowserStack Public Report ${index + 1}`
      : 'View BrowserStack Public Report';
    links.push(`[${label}](${url})`);
  });

  return [txt(links.join('  |  '), { wrap: true, weight: 'Bolder' })];
}

function buildSummaryCard() {
  const statusColor = totalFailed > 0 ? 'Attention' : 'Good';

  return wrapCard([
    txt(`${suiteName} Execution Summary`, {
      weight: 'Bolder',
      size: 'ExtraLarge',
      wrap: true,
    }),
    {
      type: 'TextBlock',
      text: `Overall Status: **${overallStatus}**`,
      wrap: true,
      color: statusColor,
      size: 'Large',
    },
    buildSummaryTable(),
    ...buildReportLinks(),
  ]);
}

async function sendCard(card) {
  try {
    const response = await axios.post(webhookUrl, card, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 30_000,
      ...(httpsAgent ? { httpsAgent } : {}),
    });
    console.log(`Teams notification sent successfully (HTTP ${response.status})`);
  } catch (error) {
    console.error('Failed to send Teams notification.');
    if (error.response) {
      console.error(`HTTP ${error.response.status}`);
      console.error(typeof error.response.data === 'string'
        ? error.response.data
        : JSON.stringify(error.response.data));
    } else {
      console.error(error.message);
    }
    process.exit(1);
  }
}

await sendCard(buildSummaryCard());


