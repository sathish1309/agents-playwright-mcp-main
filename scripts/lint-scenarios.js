/**
 * lint-scenarios.js
 *
 * Validates every *.md file under scenarios/ against the v5.1 structured
 * scenario template. Exits non-zero if any violation is found (CLI mode).
 * Can also be imported and called programmatically via lint().
 *
 * Usage (CLI):  node scripts/lint-scenarios.js [--dir=scenarios/]
 * Usage (ESM):  import { lint } from './scripts/lint-scenarios.js'
 *               const result = lint({ dir: 'scenarios' })
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, extname } from 'path';
import { VALID_ENVS, AUTH_ENVS } from '../fixtures/test-data/environments.js';
import { SITES, VALID_SITES } from '../fixtures/test-data/sites.js';
import { VALID_TAGS } from '../fixtures/test-data/tags.js';

/**
 * Apex hostnames (e.g. "demowebshop.tricentis.com") derived from every configured site URL in
 * fixtures/test-data/sites.js, so the hardcoded-hostname check below never drifts from
 * the actual site registry. A bare hostname literal in scenario prose is just as much a
 * hardcoded-URL smell as a full https:// literal — it bypasses the <site>/<domain>
 * Examples-table parameterisation the framework's own Scenario Outline convention
 * expects (see .github/prompts/scenario-template.prompt.md).
 * @type {string[]}
 */
const SITE_HOSTNAMES = [
  ...new Set(
    Object.values(SITES)
      .flatMap((envs) => Object.values(envs))
      .map((url) => new URL(url).hostname.replace(/^(?:www|dev|qa|stage)\./, ''))
  ),
];

const REQUIRED_SECTIONS = [
  '**Tags:**',
  '**Environment:**',
  '**Preconditions:**',
  '**Actions:**',
  '**Expected Results:**',
];

const DATA_TAGS = ['@uses-synthetic-data', '@uses-real-data'];

/**
 * Lint all scenario markdown files in a directory.
 * @param {{ dir?: string }} options
 * @returns {{ errors: string[], warnings: string[], scenarioCount: number }}
 */
export function lint({ dir = 'scenarios' } = {}) {
  const errors = [];
  const warnings = [];
  let scenarioCount = 0;

  function walkDir(d) {
    if (!existsSync(d)) {
      warnings.push(`${d}: directory not found — skipping`);
      return;
    }
    for (const entry of readdirSync(d)) {
      const full = join(d, entry);
      if (statSync(full).isDirectory()) {
        walkDir(full);
      } else if (extname(entry) === '.md' && !/^readme$/i.test(entry.replace(/\.md$/, ''))) {
        lintFile(full);
      }
    }
  }

  function lintFile(filePath) {
    const content = readFileSync(filePath, 'utf-8');
    const scenarioBlocks = content.split(/^## Scenario:/m).slice(1);

    if (scenarioBlocks.length === 0) {
      warnings.push(`${filePath}: no scenario blocks found (## Scenario: heading)`);
      return;
    }

    // Every scenario file must start with a "# <Feature Title>" heading before its first
    // "## Scenario:" block — this becomes the generated .feature file's Feature: title.
    // One heading per file (one scenario file compiles to exactly one .feature file).
    const preamble = content.split(/^## Scenario:/m)[0];
    if (!/^#\s+.+$/m.test(preamble)) {
      errors.push(
        `${filePath}: missing required "# <Feature Title>" heading before the first ` +
          '"## Scenario:" block'
      );
    }

    for (const block of scenarioBlocks) {
      scenarioCount++;
      const title = block.split('\n')[0].trim();
      const label = `${filePath} — Scenario: ${title}`;

      // Preconditions/Actions/Expected Results text only — excludes Tags/Environment/
      // Test Data/Examples, so placeholder- and hardcoded-value checks below never
      // false-positive on a legitimate Examples table value (e.g. "demowebshop.tricentis.com" as a
      // <domain> column's data row) or other non-prose section.
      const proseText = ['Preconditions', 'Actions', 'Expected Results']
        .map((s) => block.match(new RegExp(`\\*\\*${s}:\\*\\*([\\s\\S]*?)(?=\\n\\*\\*|$)`))?.[1] ?? '')
        .join(' ');

      for (const section of REQUIRED_SECTIONS) {
        if (!block.includes(section)) {
          errors.push(`${label}: missing required section "${section}"`);
        }
      }

      const tagsMatch = block.match(/\*\*Tags:\*\*(.+)/);
      const tags = tagsMatch ? tagsMatch[1] : '';

      // Validate every @tag against the canonical whitelist — catches an invented or
      // misspelled tag (e.g. "@ui") at author time instead of at PR review.
      const tagTokens = [...new Set(tags.match(/@[\w-]+/g) ?? [])];
      for (const tag of tagTokens) {
        if (!VALID_TAGS.includes(tag)) {
          errors.push(
            `${label}: unknown tag "${tag}" — must be one of: ${VALID_TAGS.join(', ')} ` +
              '(add it to fixtures/test-data/tags.js if this is a genuinely new tag)'
          );
        }
      }

      const envMatch = block.match(/\*\*Environment:\*\*\s*(\S+)/);
      if (envMatch) {
        const env = envMatch[1].trim();
        if (!VALID_ENVS.includes(env)) {
          errors.push(`${label}: invalid Environment value "${env}" — must be one of: ${VALID_ENVS.join(', ')}`);
        }
        if (AUTH_ENVS.includes(env)) {
          const hasDataTag = DATA_TAGS.some((t) => tags.includes(t));
          if (!hasDataTag) {
            errors.push(`${label}: Environment "${env}" requires @uses-synthetic-data or @uses-real-data in Tags`);
          }
        }
      }

      // Validate optional **Site:** field - only flagged when present.
      // Omitting the field defaults to techno (no error).
      const siteMatch = block.match(/\*\*Site:\*\*\s*(\S+)/);
      if (siteMatch) {
        const site = siteMatch[1].trim();
        if (!VALID_SITES.includes(site)) {
          errors.push(
            `${label}: invalid Site value "${site}" - must be one of: ${VALID_SITES.join(', ')}`
          );
        }
      }

      // Validate optional **Examples:** table — presence marks this scenario as a
      // Scenario Outline. Any "<name>" placeholder used in Preconditions/Actions/
      // Expected Results must have a matching Examples column, and vice versa (no
      // typos, no orphan columns). A "site" column is cross-checked against
      // VALID_SITES the same way **Site:** is above, and the two are mutually
      // exclusive — one pins a single site, the other varies it per row.
      const examplesMatch = block.match(/\*\*Examples:\*\*([\s\S]*?)(?=\n\*\*|$)/);
      if (examplesMatch) {
        const tableLines = examplesMatch[1]
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l.startsWith('|'));

        if (tableLines.length < 2) {
          errors.push(
            `${label}: **Examples:** table must have a header row and at least one data row`
          );
        } else {
          const toCells = (line) => line.split('|').slice(1, -1).map((c) => c.trim());
          const isSeparatorRow = (line) => toCells(line).every((c) => /^:?-+:?$/.test(c));
          const headerCells = toCells(tableLines[0]);
          const dataLines = isSeparatorRow(tableLines[1]) ? tableLines.slice(2) : tableLines.slice(1);

          if (dataLines.length === 0) {
            errors.push(`${label}: **Examples:** table has a header row but no data rows`);
          }

          const raggedRow = dataLines.find((line) => toCells(line).length !== headerCells.length);
          if (raggedRow) {
            errors.push(
              `${label}: **Examples:** row "${raggedRow}" has a different column count than the header`
            );
          }

          const usedPlaceholders = new Set([...proseText.matchAll(/<(\w+)>/g)].map((m) => m[1]));
          const headerSet = new Set(headerCells);

          for (const placeholder of usedPlaceholders) {
            if (!headerSet.has(placeholder)) {
              errors.push(
                `${label}: uses placeholder <${placeholder}> but no matching column in **Examples:**`
              );
            }
          }
          for (const header of headerCells) {
            if (!usedPlaceholders.has(header)) {
              errors.push(
                `${label}: **Examples:** column "${header}" is never referenced as <${header}> ` +
                  'in Preconditions/Actions/Expected Results'
              );
            }
          }

          if (headerSet.has('site')) {
            if (siteMatch) {
              errors.push(
                `${label}: has both **Site:** and an **Examples:** "site" column — remove one ` +
                  '(they contradict each other)'
              );
            }
            const siteColIndex = headerCells.indexOf('site');
            for (const line of dataLines) {
              const value = toCells(line)[siteColIndex];
              if (value && !VALID_SITES.includes(value)) {
                errors.push(
                  `${label}: **Examples:** "site" column has invalid value "${value}" — must be ` +
                    `one of: ${VALID_SITES.join(', ')}`
                );
              }
            }
          }
        }
      }

      // Flag any raw URL in scenario prose (Preconditions/Actions/Expected Results) -
      // scenarios must use site/page-label steps, never a literal https:// URL.
      const rawUrlMatch = block.match(/https?:\/\/\S+/);
      if (rawUrlMatch) {
        errors.push(
          `${label}: contains a raw URL "${rawUrlMatch[0]}" - use a site/page-label step ` +
            `(e.g. "Given I am on the littmann site at the \\"...\\" page") instead of a ` +
            'hardcoded URL'
        );
      }

      // Flag a bare site hostname (e.g. "demowebshop.tricentis.com", no scheme) in scenario prose —
      // the same hardcoded-value smell as a raw URL above, just without "https://". Only
      // scans Preconditions/Actions/Expected Results (proseText), not the Examples table
      // itself, where a domain value legitimately appears as Scenario Outline data (see
      // the worked example in scenario-template.prompt.md). A multi-site scenario should
      // vary this via a <domain>/<site> Examples column instead.
      const hostnameHit = SITE_HOSTNAMES.find((host) => proseText.includes(host));
      if (hostnameHit) {
        errors.push(
          `${label}: contains the hardcoded hostname "${hostnameHit}" — use a <domain>/` +
            '<site> Examples placeholder (Scenario Outline) or a fixtures/test-data/ ' +
            'value instead of a literal site hostname'
        );
      }
    }
  }

  walkDir(dir);
  return { errors, warnings, scenarioCount };
}

// CLI entry point — only runs when invoked directly
if (process.argv[1] && process.argv[1].endsWith('lint-scenarios.js')) {
  const args = process.argv.slice(2);
  const dirArg = args.find((a) => a.startsWith('--dir='))?.split('=')[1] ?? 'scenarios';
  const result = lint({ dir: dirArg });

  for (const w of result.warnings) console.warn(`[WARN] ${w}`);
  for (const e of result.errors) console.error(`[ERROR] ${e}`);

  if (result.errors.length > 0) {
    console.error(`\n[lint-scenarios] ${result.errors.length} error(s) found. Fix before committing.`);
    process.exit(1);
  } else {
    console.log(`[lint-scenarios] All scenario files valid. (${result.scenarioCount} scenarios checked)`);
  }
}
