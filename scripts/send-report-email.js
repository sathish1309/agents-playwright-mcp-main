/**
 * send-report-email.js (v5.1)
 *
 * Reads playwright-report/results.json and sends an HTML email with:
 *   - Summary table (total / passed / failed / skipped / flaky / duration)
 *   - Scenario-level detail grouped by feature file with Gherkin names and status icons
 *
 * If SMTP_HOST is not set, exits silently (email is opt-in).
 * If results.json is missing, exits with code 1.
 * If the relay presents a self-signed/internal CA cert, set SMTP_CA_CERT_PATH
 * to a PEM file to trust it (see scripts/sendToTeams.js for the same pattern).
 *
 * Usage: node scripts/send-report-email.js
 */

import nodemailer from 'nodemailer';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import tls from 'node:tls';
import { parseResults, runStatus, statsFromScenarios } from './lib/results-parser.js';
import { escapeHtml } from './lib/html-escape.js';
import { sanitizeUrl } from './lib/url-safety.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RESULTS_FILE = resolve(__dirname, '../playwright-report/results.json');
const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  await main();
}

/**
 * Merges the system CA store with an optional custom CA (e.g. an internal
 * relay's self-signed root) pointed to by SMTP_CA_CERT_PATH. Mirrors the
 * pattern used by scripts/sendToTeams.js for TEAMS_CA_CERT_PATH.
 * @returns {string[]} CA certificates to trust for the SMTP TLS handshake.
 */
function loadCaBundle() {
  const caCertPathRaw = process.env.SMTP_CA_CERT_PATH?.trim();
  if (!caCertPathRaw) return tls.rootCertificates;

  const caCertPath = resolve(caCertPathRaw);
  if (!existsSync(caCertPath)) {
    console.warn(`[email] SMTP_CA_CERT_PATH does not exist: ${caCertPath}. Using system CA only.`);
    return tls.rootCertificates;
  }
  try {
    const customCa = readFileSync(caCertPath, 'utf8').trim();
    return customCa ? [...tls.rootCertificates, customCa] : tls.rootCertificates;
  } catch (error) {
    console.warn(`[email] Failed to read SMTP_CA_CERT_PATH file: ${caCertPath}. Using system CA only.`);
    console.warn(error.message);
    return tls.rootCertificates;
  }
}

/**
 * Reads results.json, builds the HTML report, and sends it via SMTP.
 * @returns {Promise<void>}
 */
async function main() {
  const SMTP_HOST = process.env.SMTP_HOST;

  if (!SMTP_HOST) {
    console.warn('[email] SMTP_HOST not set — skipping email report.');
    process.exit(0);
  }

  if (!existsSync(RESULTS_FILE)) {
    console.error(`[email] Results file not found: ${RESULTS_FILE}`);
    process.exit(1);
  }

  const results = JSON.parse(readFileSync(RESULTS_FILE, 'utf-8'));
  const { stats, scenarios } = parseResults(results);

  const suiteName = process.env.REPORT_SUITE_NAME ?? 'Playwright Tests';
  const runUrl = process.env.REPORT_RUN_URL ?? '';
  const pagesUrl = process.env.PAGES_URL ?? '';
  const browserstackPublicUrls = (process.env.BROWSERSTACK_PUBLIC_URLS ?? '')
    .split(/[\n,]/)
    .map((url) => url.trim())
    .filter(Boolean);
  const { label: statusLabel, colour: statusColour } = runStatus(stats);

  const html = buildHtml({
    suiteName,
    stats,
    scenarios,
    statusColour,
    statusLabel,
    runUrl,
    pagesUrl,
    browserstackPublicUrls,
  });

  const smtpPort = parseInt(process.env.SMTP_PORT ?? '587', 10);
  // Some internal relays (e.g. port 25 mail relays) allow unauthenticated
  // submission — nodemailer must omit `auth` entirely in that case, since
  // passing { user: undefined, pass: undefined } still triggers an AUTH attempt.
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: smtpPort,
    secure: smtpPort === 465,
    ...(process.env.SMTP_USER ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } } : {}),
    tls: { ca: loadCaBundle() },
  });

  const info = await transporter.sendMail({
    from: process.env.REPORT_EMAIL_FROM ?? 'ci-noreply@example.com',
    to: process.env.REPORT_EMAIL_TO ?? '',
    subject: `[${statusLabel}] ${suiteName} — ${stats.passed}/${stats.total} passed`,
    html,
  });

  // Logged for IT/mail-server triage: sendMail() resolving only confirms the
  // relay accepted the message during the SMTP conversation, not that it was
  // actually delivered to the final inbox — messageId + the relay's response
  // line are what IT needs to trace it on their end.
  console.log(`[email] Report sent to ${process.env.REPORT_EMAIL_TO} — ${statusLabel}`);
  console.log(`[email] messageId: ${info.messageId}`);
  console.log(`[email] SMTP response: ${info.response}`);
  console.log(`[email] envelope: ${JSON.stringify(info.envelope)}`);
  console.log(`[email] accepted: ${JSON.stringify(info.accepted)}`);
  console.log(`[email] rejected: ${JSON.stringify(info.rejected)}`);
}

function statusIcon(status) {
  if (status === 'passed') return '🟢';
  if (status === 'failed' || status === 'timedOut') return '🔴';
  return '⏭️';
}

function buildScenarioRows(scenarios) {
  const byFile = {};
  for (const s of scenarios) {
    if (!byFile[s.file]) byFile[s.file] = [];
    byFile[s.file].push(s);
  }

  let html = '';
  for (const [file, items] of Object.entries(byFile)) {
    html += `<tr><td colspan="3" style="background:#f0f0f0;padding:6px 8px;font-weight:bold;font-size:11px;color:#555;">${escapeHtml(file)}</td></tr>`;
    for (const item of items) {
      const icon = statusIcon(item.status);
      const errorCell = item.error
        ? `<br><span style="color:#cc0000;font-size:10px;">${escapeHtml(item.error)}</span>`
        : '';
      html += `<tr>
        <td style="padding:5px 8px;border-bottom:1px solid #eee;">${icon}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #eee;font-size:11px;">${escapeHtml(item.title)}${errorCell}</td>
        <td style="padding:5px 8px;border-bottom:1px solid #eee;font-size:10px;color:#888;">${escapeHtml(item.status)}</td>
      </tr>`;
    }
  }
  return html;
}

function buildCategoryBreakdown(functionalStats, apiStats) {
  const row = (label, s) => `<tr>
    <td style="padding:6px 8px;border:1px solid #ddd;font-weight:bold;width:160px;">${label}</td>
    <td style="padding:6px 8px;border:1px solid #ddd;">${s.total}</td>
    <td style="padding:6px 8px;border:1px solid #ddd;color:#007700;">${s.passed}</td>
    <td style="padding:6px 8px;border:1px solid #ddd;color:#cc0000;">${s.failed}</td>
    <td style="padding:6px 8px;border:1px solid #ddd;color:#888;">${s.skipped}</td>
  </tr>`;

  return `<h3 style="font-size:13px;margin-top:20px;">By Category</h3>
  <table style="border-collapse:collapse;width:auto;margin-bottom:16px;">
    <tr style="background:#e8e8e8;">
      <th style="padding:6px 8px;text-align:left;">Category</th>
      <th style="padding:6px 8px;text-align:left;">Total</th>
      <th style="padding:6px 8px;text-align:left;">Passed</th>
      <th style="padding:6px 8px;text-align:left;">Failed</th>
      <th style="padding:6px 8px;text-align:left;">Skipped</th>
    </tr>
    ${row('Functional Regression', functionalStats)}
    ${row('API', apiStats)}
  </table>`;
}

function buildScenarioSection(heading, scenarios) {
  return `<h3 style="font-size:13px;margin-top:20px;">${escapeHtml(heading)}</h3>
  <table style="border-collapse:collapse;width:auto;min-width:420px;font-size:12px;">
    <tr style="background:#e8e8e8;">
      <th style="padding:5px 8px;text-align:left;width:24px;"></th>
      <th style="padding:5px 8px;text-align:left;">Scenario</th>
      <th style="padding:5px 8px;text-align:left;width:70px;">Status</th>
    </tr>
    ${buildScenarioRows(scenarios)}
  </table>`;
}

export function buildHtml({
  suiteName,
  stats,
  scenarios,
  statusColour,
  statusLabel,
  runUrl,
  pagesUrl,
  browserstackPublicUrls = [],
}) {
  const safeSuiteName = escapeHtml(suiteName);
  const safeRunUrl = escapeHtml(sanitizeUrl(runUrl));
  const safePagesUrl = escapeHtml(sanitizeUrl(pagesUrl));
  const runLink = safeRunUrl ? `<p><a href="${safeRunUrl}" style="color:#1a73e8;">View CI Run</a></p>` : '';
  const pagesLink = safePagesUrl ? `<p><a href="${safePagesUrl}" style="color:#1a73e8;">View Full HTML Report</a></p>` : '';
  const browserstackPublicLinks = browserstackPublicUrls
    .map(sanitizeUrl)
    .filter(Boolean)
    .map((url, index) => {
      const label = browserstackPublicUrls.length > 1
        ? `View BrowserStack Public Report ${index + 1}`
        : 'View BrowserStack Public Report';
      return `<p><a href="${escapeHtml(url)}" style="color:#1a73e8;">${label}</a></p>`;
    })
    .join('');

  // A run only mixes categories when it's a combined regression/smoke job (functional
  // + API in one report.json, see merge-results.js) — keep single-category runs (pure
  // API Tests workflow, Visual Regression Tests) exactly as before, no empty sections.
  const functionalScenarios = scenarios.filter((s) => s.category !== 'api');
  const apiScenarios = scenarios.filter((s) => s.category === 'api');
  const hasBothCategories = functionalScenarios.length > 0 && apiScenarios.length > 0;
  const categoryBreakdown = hasBothCategories
    ? buildCategoryBreakdown(statsFromScenarios(functionalScenarios), statsFromScenarios(apiScenarios))
    : '';
  const scenarioSections = hasBothCategories
    ? buildScenarioSection('Functional Regression Scenarios', functionalScenarios)
      + buildScenarioSection('API Scenarios', apiScenarios)
    : buildScenarioSection('Scenario Detail', scenarios);

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;color:#333;max-width:700px;margin:0 auto;padding:20px;">
  <h2 style="color:${statusColour};">${safeSuiteName} &mdash; ${statusLabel}</h2>
  <table style="border-collapse:collapse;width:auto;margin-bottom:16px;">
    <tr><td style="padding:6px 8px;border:1px solid #ddd;font-weight:bold;width:160px;">Total</td><td style="padding:6px 8px;border:1px solid #ddd;">${stats.total}</td></tr>
    <tr style="background:#f9f9f9;"><td style="padding:6px 8px;border:1px solid #ddd;font-weight:bold;color:#007700;">Passed</td><td style="padding:6px 8px;border:1px solid #ddd;">${stats.passed}</td></tr>
    <tr><td style="padding:6px 8px;border:1px solid #ddd;font-weight:bold;color:#cc0000;">Failed</td><td style="padding:6px 8px;border:1px solid #ddd;">${stats.failed}</td></tr>
    <tr style="background:#f9f9f9;"><td style="padding:6px 8px;border:1px solid #ddd;font-weight:bold;color:#888;">Skipped</td><td style="padding:6px 8px;border:1px solid #ddd;">${stats.skipped}</td></tr>
    <tr><td style="padding:6px 8px;border:1px solid #ddd;font-weight:bold;color:#e67e00;">Flaky</td><td style="padding:6px 8px;border:1px solid #ddd;">${stats.flaky}</td></tr>
    <tr style="background:#f9f9f9;"><td style="padding:6px 8px;border:1px solid #ddd;font-weight:bold;">Duration</td><td style="padding:6px 8px;border:1px solid #ddd;">${stats.duration}</td></tr>
  </table>
  ${runLink}${pagesLink}${browserstackPublicLinks}
  ${categoryBreakdown}
  ${scenarioSections}
  <p style="color:#888;font-size:11px;margin-top:20px;">Generated by Playwright CI — do not reply to this email.</p>
</body></html>`;
}
