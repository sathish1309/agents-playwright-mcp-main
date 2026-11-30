#!/usr/bin/env node
/**
 * setup-snapshot-cache.js
 *
 * One-time local setup for the DOM snapshot cache used by @solventum-tester.
 * Creates the .dom-snapshots/ folder structure and verifies .gitignore.
 *
 * Usage:
 *   node scripts/setup-snapshot-cache.js
 *
 * Safe to re-run — existing folders and files are never overwritten.
 */

import { mkdirSync, existsSync, readFileSync, appendFileSync } from 'fs';
import { join } from 'path';

const ROOT = process.cwd();
const CACHE_ROOT = join(ROOT, '.dom-snapshots');
const GITIGNORE = join(ROOT, '.gitignore');
const GITIGNORE_ENTRY = '\n# DOM snapshot cache — local only, not committed\n.dom-snapshots/\n';
const GITIGNORE_MARKER = '.dom-snapshots/';

// All environment/site combinations to create
const FOLDERS = [
  'stage/solventum',
  'stage/littmann',
  'stage/adobe-learning',
  'prod-public/solventum',
  'prod-public/littmann',
  'prod-public/adobe-learning',
  'qa/solventum',
  'qa/littmann',
  'dev/solventum',
  'dev/littmann',
];

let errors = 0;

console.log('\n=== Solventum DOM Snapshot Cache Setup ===\n');

// Step 1 — Create folder structure
console.log('Creating .dom-snapshots/ folder structure...');
for (const folder of FOLDERS) {
  const fullPath = join(CACHE_ROOT, folder);
  if (existsSync(fullPath)) {
    console.log(`  [skip]    .dom-snapshots/${folder}  (already exists)`);
  } else {
    mkdirSync(fullPath, { recursive: true });
    console.log(`  [created] .dom-snapshots/${folder}`);
  }
}

// Step 2 — Verify / update .gitignore
console.log('\nChecking .gitignore...');
if (!existsSync(GITIGNORE)) {
  console.log('  [warning] .gitignore not found at project root — skipping gitignore check.');
  console.log('            Manually add ".dom-snapshots/" to your .gitignore before committing.');
} else {
  const content = readFileSync(GITIGNORE, 'utf8');
  if (content.includes(GITIGNORE_MARKER)) {
    console.log('  [ok]      .dom-snapshots/ is already in .gitignore');
  } else {
    appendFileSync(GITIGNORE, GITIGNORE_ENTRY, 'utf8');
    console.log('  [added]   .dom-snapshots/ added to .gitignore');
  }
}

// Step 3 — Final result
console.log('\n==========================================');
if (errors === 0) {
  console.log('Setup complete.\n');
  console.log('Next steps:');
  console.log('  1. Open Copilot Chat in VS Code');
  console.log('  2. Select @solventum-tester');
  console.log('  3. Type: refresh all snapshots');
  console.log('     (Do this now, then every Monday morning)\n');
} else {
  console.error(`Setup finished with ${errors} error(s). Fix the errors
    above before using the snapshot cache.\n`);
  process.exit(1);
}
