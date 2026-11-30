/**
 * build-report-index.js
 *
 * Generates GitHub Pages output:
 *   - gh-pages/index.html          — logo header + latest status per suite
 *   - gh-pages/suites/<slug>/      — full execution history for one suite
 *   - gh-pages/trends/<slug>/      — Chart.js pass-rate-over-time dashboard for one suite
 *   - gh-pages/reports/<date>/     — per-day aggregator listing every suite run for that date
 *
 * --category and --report-subdir let one workflow_run publish more than one row (e.g.
 * regression.yml's merged results.json contains both functional and api scenarios,
 * each with their own standalone HTML report at playwright-report/functional/ and
 * playwright-report/api/ — see merge-results.js). When passed, stats are scoped to
 * that category's scenarios and the run's report link points at that subfolder
 * instead of the whole (mixed) playwright-report/ directory.
 *
 * Usage: node scripts/build-report-index.js --suite="Regression Tests" --run-id=12345
 *        node scripts/build-report-index.js --suite="Regression Tests - API" \
 *          --run-id=12345 --category=api --report-subdir=api
 */

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, statSync, cpSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parseResults, runStatus, statsFromScenarios } from './lib/results-parser.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const args = Object.fromEntries(
  process.argv.slice(2)
    .filter((a) => a.startsWith('--'))
    .map((a) => a.slice(2).split('='))
);

const suiteName = args['suite'] ?? 'Regression Tests';
const runId = args['run-id'] ?? 'local';
const category = args['category']; // 'functional' | 'api' | undefined (unscoped)
const reportSubdir = args['report-subdir']; // subfolder of playwright-report/ to link to

const resultsPath = join(ROOT, 'playwright-report', 'results.json');
if (!existsSync(resultsPath)) {
  console.log('[build-report-index] playwright-report/results.json not found — skipping.');
  process.exit(0);
}

const results = JSON.parse(readFileSync(resultsPath, 'utf-8'));
const { scenarios, stats: allStats } = parseResults(results);
const stats = category
  ? statsFromScenarios(scenarios.filter((s) => s.category === category))
  : allStats;
const dateStr = new Date().toISOString().slice(0, 10);
const dirName = `${dateStr}-${suiteName.toLowerCase().replace(/\s+/g, '-')}-${runId}`;

const ghPages = join(ROOT, 'gh-pages');
const runDir = join(ghPages, 'reports', dirName);
mkdirSync(runDir, { recursive: true });
mkdirSync(join(ghPages, 'assets'), { recursive: true });

// Copy the full Playwright HTML report (index.html, data/, trace/, raw results.json) so
// the run-history link resolves to an actual report page instead of a bare directory.
// Scoped to reportSubdir (e.g. 'functional' or 'api') when given, so each category's
// row links to its own standalone report rather than the mixed top-level one.
const reportSourceDir = reportSubdir
  ? join(ROOT, 'playwright-report', reportSubdir)
  : join(ROOT, 'playwright-report');
if (!existsSync(reportSourceDir)) {
  // Fail loudly instead of silently publishing a row whose link 404s: a missing
  // --report-subdir means the upstream CI job never produced that category's
  // standalone report (crashed, got skipped, or downloaded a stale/partial artifact).
  console.error(`[build-report-index] report source not found: ${reportSourceDir}`);
  process.exit(1);
}
cpSync(reportSourceDir, runDir, { recursive: true });

// Logo lives in the repo (not gh-pages), so it survives across jobs like any source file.
const logoSrc = join(ROOT, 'assets', 'solventum-logo.png');
if (existsSync(logoSrc)) {
  cpSync(logoSrc, join(ghPages, 'assets', 'solventum-logo.png'));
}

// Written by the test workflows (smoke/regression/visual.yml) right before upload-artifact.
const environmentPath = join(ROOT, 'playwright-report', 'environment.txt');
const environment = existsSync(environmentPath) ? readFileSync(environmentPath, 'utf-8').trim() : 'unknown';

writeFileSync(
  join(runDir, 'summary.json'),
  JSON.stringify({ date: dateStr, runId, dirName, suiteName, environment, stats }, null, 2),
  'utf-8'
);

const reportsDir = join(ghPages, 'reports');
// Every run directory ever published (not just the retained last-30), so day-aggregator
// and per-suite history/trends pages stay complete over time.
const allRuns = readdirSync(reportsDir)
  .filter((d) => statSync(join(reportsDir, d)).isDirectory() && existsSync(join(reportsDir, d, 'summary.json')))
  .map((dir) => {
    try {
      return JSON.parse(readFileSync(join(reportsDir, dir, 'summary.json'), 'utf-8'));
    } catch { return null; }
  })
  .filter(Boolean);

const byDirNameDesc = (a, b) => (a.dirName < b.dirName ? 1 : -1);

// Per-day aggregator pages: every suite that ran on a given date.
const runsByDate = new Map();
for (const run of allRuns) {
  if (!runsByDate.has(run.date)) runsByDate.set(run.date, []);
  runsByDate.get(run.date).push(run);
}
for (const [date, runs] of runsByDate) {
  const dayDir = join(reportsDir, date);
  mkdirSync(dayDir, { recursive: true });
  writeFileSync(join(dayDir, 'index.html'), buildDayIndex({ date, runs }), 'utf-8');
}

// Per-suite history + trends pages: every run of one suite, across every date.
const runsBySuite = new Map();
for (const run of allRuns) {
  if (!runsBySuite.has(run.suiteName)) runsBySuite.set(run.suiteName, []);
  runsBySuite.get(run.suiteName).push(run);
}
const latestBySuite = [];
for (const [name, runs] of runsBySuite) {
  const sortedRuns = [...runs].sort(byDirNameDesc);
  const slug = slugify(name);
  latestBySuite.push({ suiteName: name, slug, environment: sortedRuns[0].environment ?? 'unknown', stats: sortedRuns[0].stats });

  const suiteDir = join(ghPages, 'suites', slug);
  mkdirSync(suiteDir, { recursive: true });
  writeFileSync(join(suiteDir, 'index.html'), buildSuiteHistory({ suiteName: name, slug, runs: sortedRuns }), 'utf-8');

  const suiteTrendsDir = join(ghPages, 'trends', slug);
  mkdirSync(suiteTrendsDir, { recursive: true });
  writeFileSync(join(suiteTrendsDir, 'index.html'), buildSuiteTrends({ suiteName: name, runs: sortedRuns }), 'utf-8');
}
latestBySuite.sort((a, b) => a.suiteName.localeCompare(b.suiteName));

writeFileSync(join(ghPages, 'index.html'), buildIndex({ latestBySuite }), 'utf-8');

console.log(`[build-report-index] GitHub Pages index built. Run directory: reports/${dirName}`);

function slugify(name) {
  return name.toLowerCase().replace(/\s+/g, '-');
}

function passRate(s) {
  return s.total > 0 ? Math.round((s.passed / s.total) * 100) : 0;
}

function buildDayIndex({ date, runs }) {
  const sorted = [...runs].sort(byDirNameDesc);
  const rows = sorted.map((r) => {
    const { label, colour } = runStatus(r.stats);
    return `<tr><td style="padding:5px 8px;"><a href="../${r.dirName}/">${r.suiteName}</a></td><td style="padding:5px 8px;">${r.runId}</td><td style="padding:5px 8px;color:${colour};font-weight:bold;">${label}</td><td style="padding:5px 8px;">${r.stats.passed}/${r.stats.total}</td><td style="padding:5px 8px;">${passRate(r.stats)}%</td></tr>`;
  }).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${date} — CI Reports</title>
<style>body{font-family:Arial,sans-serif;max-width:900px;margin:40px auto;padding:20px;color:#333;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #ddd;text-align:left;}th{background:#f5f5f5;padding:6px 8px;}</style></head>
<body><h1>${date}</h1><p><a href="../../">&larr; Back to index</a></p>
<h3>All runs on this date (${sorted.length})</h3>
<table><tr><th>Suite</th><th>Run ID</th><th>Result</th><th>Passed/Total</th><th>Pass Rate</th></tr>${rows}</table>
</body></html>`;
}

function buildIndex({ latestBySuite }) {
  const rows = latestBySuite.map(({ suiteName: name, slug, environment: env, stats: s }) => {
    const { label, colour } = runStatus(s);
    return `<tr><td style="padding:5px 8px;"><a href="suites/${slug}/">${name}</a></td><td style="padding:5px 8px;">${env}</td><td style="padding:5px 8px;color:${colour};font-weight:bold;">${label}</td><td style="padding:5px 8px;">${s.passed}/${s.total}</td><td style="padding:5px 8px;">${passRate(s)}%</td></tr>`;
  }).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Solventum - MarTech: Automation Test Execution Status</title>
<style>body{font-family:Arial,sans-serif;max-width:900px;margin:40px auto;padding:20px;color:#333;}
table{border-collapse:collapse;width:100%;}th,td{border:1px solid #ddd;text-align:left;}th{background:#f5f5f5;padding:6px 8px;}
header{display:flex;align-items:center;gap:16px;background:#0b1f3a;padding:20px 24px;border-radius:6px;margin-bottom:24px;}
header img{height:32px;}header h1{color:#fff;margin:0;font-size:25px;}
a{color:#1a73e8;}</style></head>
<body>
<header><img src="assets/solventum-logo.png" alt="Solventum logo"><h1>Solventum - MarTech: Automation Test Execution Status</h1></header>
<h2>Latest Run Status</h2>
<table><tr><th>Suite</th><th>Environment</th><th>Result</th><th>Passed/Total</th><th>Pass Rate</th></tr>${rows}</table>
</body></html>`;
}

function buildSuiteHistory({ suiteName: name, slug, runs }) {
  const rows = runs.map((r) => {
    const { label, colour } = runStatus(r.stats);
    return `<tr><td style="padding:5px 8px;"><a href="../../reports/${r.dirName}/">${r.date}</a></td><td style="padding:5px 8px;">${r.runId}</td><td style="padding:5px 8px;">${r.environment ?? 'unknown'}</td><td style="padding:5px 8px;color:${colour};font-weight:bold;">${label}</td><td style="padding:5px 8px;">${r.stats.passed}/${r.stats.total}</td><td style="padding:5px 8px;">${passRate(r.stats)}%</td></tr>`;
  }).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${name} — CI Reports</title>
<style>body{font-family:Arial,sans-serif;max-width:900px;margin:40px auto;padding:20px;color:#333;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #ddd;text-align:left;}th{background:#f5f5f5;padding:6px 8px;}</style></head>
<body><h1>${name}</h1><p><a href="../../">&larr; Back to index</a></p>
<p><a href="../../trends/${slug}/">Show past trends &rarr;</a></p>
<h3>Execution History (${runs.length})</h3>
<table><tr><th>Date</th><th>Run ID</th><th>Environment</th><th>Result</th><th>Passed/Total</th><th>Pass Rate</th></tr>${rows}</table>
</body></html>`;
}

function buildSuiteTrends({ suiteName: name, runs }) {
  const chronological = [...runs].reverse();
  const labels = chronological.map((r) => r.date);
  const rates = chronological.map((r) => passRate(r.stats));
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${name} — Trends</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js"></script>
<style>body{font-family:Arial,sans-serif;max-width:900px;margin:40px auto;padding:20px;color:#333;}</style>
</head><body><h1>${name} — Pass Rate Trend</h1><a href="../../suites/${slugify(name)}/">&larr; Back to ${name}</a>
<canvas id="chart" style="margin-top:24px;"></canvas>
<script>new Chart(document.getElementById('chart'),{type:'line',data:{labels:${JSON.stringify(labels)},datasets:[{label:'Pass Rate (%)',data:${JSON.stringify(rates)},borderColor:'#1a73e8',backgroundColor:'rgba(26,115,232,0.1)',tension:0.3,fill:true}]},options:{scales:{y:{min:0,max:100}},plugins:{legend:{display:false}}}});</script>
</body></html>`;
}
