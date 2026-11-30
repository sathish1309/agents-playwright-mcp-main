/**
 * scrub-artifacts.js
 *
 * Scrubs PII from Playwright artifacts before they are uploaded to GitHub Actions.
 * Run AFTER the test step and BEFORE actions/upload-artifact.
 *
 * Runs for ALL environments (including prod-public) as defence-in-depth: even public
 * pages can surface contact emails/phone numbers in captured traces.
 *
 * What it scrubs:
 *   - Every *.zip in test-results/ (Playwright trace files) — every TEXTUAL entry is
 *     scrubbed (trace jsonl, network logs, captured resource bodies such as HTML/JSON).
 *     Binary entries (PNG/JPEG screenshots, fonts) are detected and skipped.
 *   - playwright-report/results.json
 *
 * LIMITATION: PII rendered as PIXELS inside screenshots/video cannot be scrubbed here.
 * Rely on the runtime pii-mask fixture (fixtures/pii-mask.fixture.js) to mask sensitive
 * regions before capture.
 *
 * Exits non-zero if any zip fails to open or repack (fail-loud, not silent).
 *
 * Usage: node scripts/scrub-artifacts.js
 * Requires: jszip (npm install --save-dev jszip)
 */

import { readdirSync, readFileSync, writeFileSync, statSync } from 'fs';
import { join, extname } from 'path';
import JSZip from 'jszip';
import { scrubText } from './pii-patterns.js';

const ENV_NAME = process.env.TEST_ENV ?? 'stage';

console.log(`[scrub-artifacts] Scrubbing artifacts for TEST_ENV=${ENV_NAME}`);

/**
 * Heuristically decide whether a buffer is text (so we never corrupt binary entries
 * like screenshots by running string replacement over them).
 * @param {Buffer} buf
 * @returns {boolean}
 */
function isProbablyText(buf) {
  const sample = buf.subarray(0, 8000);
  for (const byte of sample) {
    if (byte === 0) return false; // NUL byte ⇒ binary
  }
  return true;
}

let errorCount = 0;

async function scrubZip(zipPath) {
  console.log(`[scrub-artifacts] Scrubbing trace: ${zipPath}`);
  let zipData;
  try {
    zipData = readFileSync(zipPath);
  } catch (err) {
    console.error(`[scrub-artifacts] ERROR: Could not read ${zipPath}: ${err.message}`);
    errorCount++;
    return;
  }

  let zip;
  try {
    zip = await JSZip.loadAsync(zipData);
  } catch (err) {
    console.error(`[scrub-artifacts] ERROR: Could not parse zip ${zipPath}: ${err.message}`);
    errorCount++;
    return;
  }

  for (const [filename, file] of Object.entries(zip.files)) {
    if (file.dir) continue;
    const buf = await file.async('nodebuffer');
    if (isProbablyText(buf)) {
      zip.file(filename, scrubText(buf.toString('utf-8')));
    }
  }

  try {
    const scrubbed = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    writeFileSync(zipPath, scrubbed);
    console.log(`[scrub-artifacts] Scrubbed: ${zipPath}`);
  } catch (err) {
    console.error(`[scrub-artifacts] ERROR: Could not repack ${zipPath}: ${err.message}`);
    errorCount++;
  }
}

function scrubResultsJson(resultsPath) {
  const entry = statSync(resultsPath, { throwIfNoEntry: false });
  if (!entry) {
    console.log(`[scrub-artifacts] No results.json found at ${resultsPath} — skipping.`);
    return;
  }
  console.log(`[scrub-artifacts] Scrubbing results.json: ${resultsPath}`);
  const content = readFileSync(resultsPath, 'utf-8');
  writeFileSync(resultsPath, scrubText(content), 'utf-8');
  console.log('[scrub-artifacts] results.json scrubbed.');
}

const TEST_RESULTS_DIR = 'test-results';
const zips = [];
try {
  for (const entry of readdirSync(TEST_RESULTS_DIR, { recursive: true })) {
    const full = join(TEST_RESULTS_DIR, entry);
    if (extname(full) === '.zip' && statSync(full).isFile()) {
      zips.push(full);
    }
  }
} catch {
  console.log('[scrub-artifacts] test-results/ directory not found — no trace zips to scrub.');
}

for (const zipPath of zips) {
  await scrubZip(zipPath);
}

scrubResultsJson('playwright-report/results.json');

if (errorCount > 0) {
  console.error(`[scrub-artifacts] ${errorCount} error(s) — refusing artifact upload with unscrubbed content.`);
  process.exit(1);
}

console.log('[scrub-artifacts] All artifacts scrubbed successfully.');
