/**
 * check-scenario-reuse.js
 *
 * Pre-commit guard: for every staged scenarios/**\/*.md file, warn about near-duplicate
 * steps (author should reuse an existing step instead of writing a paraphrase) and hard
 * -fail on high-confidence duplicate scenarios (this scenario already exists elsewhere).
 * Exits 0 immediately if no scenario files are staged, so unrelated commits are never
 * slowed down.
 *
 * Usage (CLI):  node scripts/check-scenario-reuse.js
 * Usage (ESM):  import { checkScenarioReuse } from './scripts/check-scenario-reuse.js'
 */

import { runGitCommand } from './mcp/lib/git-helpers.js';

/**
 * pair.a/pair.b (from findDuplicateScenarios) come from Node's relative(), which uses
 * OS-native path separators (backslash on Windows). staged (from `git diff --name-only`)
 * is always forward-slash regardless of OS. Without normalizing both sides to the same
 * separator, a startsWith prefix match silently never fires on Windows, no matter how
 * exact the duplicate is. Exported so tests can exercise this exact logic directly,
 * rather than re-implementing a private copy that could drift from the real code.
 * @param {{ a: string, b: string }} pair
 * @param {string[]} staged
 * @returns {boolean}
 */
export function pairInvolvesStaged(pair, staged) {
  const toForwardSlash = (p) => p.replace(/\\/g, '/');
  const a = toForwardSlash(pair.a);
  const b = toForwardSlash(pair.b);
  return staged.map(toForwardSlash).some((f) => a.startsWith(f) || b.startsWith(f));
}

/**
 * @returns {Promise<{ warnings: string[], errors: string[], stagedScenarioCount: number }>}
 */
export async function checkScenarioReuse() {
  const warnings = [];
  const errors = [];

  let stdout;
  try {
    stdout = await runGitCommand(['diff', '--cached', '--name-only']);
  } catch (err) {
    warnings.push(`Could not determine staged files (${err.message}) — skipping reuse check.`);
    return { warnings, errors, stagedScenarioCount: 0 };
  }
  const staged = stdout
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((f) => f.startsWith('scenarios/') && f.endsWith('.md'))
    .filter((f) => !/\/readme\.md$/i.test(f));

  if (staged.length === 0) {
    return { warnings, errors, stagedScenarioCount: 0 };
  }

  const { matchScenarioSteps } = await import('./mcp/tools/match-scenario-steps.js');
  const { findDuplicateScenarios } = await import('./mcp/tools/find-duplicate-scenarios.js');

  for (const file of staged) {
    const result = await matchScenarioSteps({ scenarioPath: file });
    if (result.error) {
      warnings.push(`${file}: match_scenario_steps could not run — ${result.error}`);
      continue;
    }
    for (const near of result.near) {
      warnings.push(
        `${file} — "${near.scenario}": "${near.line}" is a near match ` +
          `(${near.similarity}) for an existing step "${near.suggestion}" in ${near.source}. ` +
          'Consider reusing it instead of authoring a new one.'
      );
    }
  }

  const dupResult = await findDuplicateScenarios({ path: 'scenarios' });
  if (dupResult.error) {
    warnings.push(`find_duplicate_scenarios could not run — ${dupResult.error}`);
  } else {
    for (const pair of dupResult.pairs) {
      if (pairInvolvesStaged(pair, staged)) {
        const a = pair.a.replace(/\\/g, '/');
        const b = pair.b.replace(/\\/g, '/');
        errors.push(
          `Duplicate scenario detected (similarity ${pair.similarity}): "${a}" ` +
            `and "${b}" share: ${pair.sharedTerms.join(', ')}. Reuse the existing ` +
            'scenario/feature instead of authoring a new one.'
        );
      }
    }
  }

  return { warnings, errors, stagedScenarioCount: staged.length };
}

// CLI entry point — only runs when invoked directly
if (process.argv[1] && process.argv[1].endsWith('check-scenario-reuse.js')) {
  const { warnings, errors, stagedScenarioCount } = await checkScenarioReuse();

  if (stagedScenarioCount === 0) {
    console.log('[check-scenario-reuse] No staged scenario files — skipping.');
  } else {
    for (const w of warnings) console.warn(`[WARN] ${w}`);
    for (const e of errors) console.error(`[ERROR] ${e}`);
  }

  if (errors.length > 0) {
    console.error(`\n[check-scenario-reuse] ${errors.length} duplicate-scenario error(s) found.`);
    process.exit(1);
  } else {
    console.log('[check-scenario-reuse] No blocking duplicates found.');
  }
}
