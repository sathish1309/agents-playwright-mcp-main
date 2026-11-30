/**
 * scenario-parser.js — Parse v5.1 structured scenario Markdown into objects.
 */

/**
 * Parse v5.1 structured scenario markdown into an array of scenario objects, one per
 * "## Scenario:" block.
 * @param {string} content - Full markdown file content.
 * @returns {Array<{ title: string, tags: string[], environment: string,
 *   preconditions: string[], testData: string[], actions: string[],
 *   expectedResults: string[], outOfScope: string[], isOutline: boolean,
 *   examplesHeaders: string[], examplesRows: string[][] }>}
 */
export function parseScenarios(content) {
  return content.split(/^## Scenario:/m).slice(1).map(parseBlock).filter(Boolean);
}

/**
 * Parse the file-level "# <Feature Title>" heading that must appear before the first
 * "## Scenario:" block. This is the v5.2 scenario template's required Feature title —
 * one per file, since one scenario markdown file compiles to exactly one .feature file
 * (possibly containing several Scenario/Scenario Outline blocks). Kept as a standalone
 * export (not folded into parseScenarios' per-scenario objects) so callers that only
 * need per-scenario data (e.g. match-scenario-steps.js) are unaffected.
 * @param {string} content - Full markdown file content.
 * @returns {string} The heading text, or '' if no "# <title>" heading is present before
 *   the first "## Scenario:" block.
 */
export function parseFeatureTitle(content) {
  const preamble = content.split(/^## Scenario:/m)[0];
  const match = preamble.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : '';
}

function parseBlock(block) {
  const title = block.split('\n')[0].trim();
  if (!title) return null;
  const { headers, rows } = extractExamplesTable(block);
  return {
    title,
    tags: extractInlineList(block, 'Tags'),
    environment: extractInlineValue(block, 'Environment'),
    preconditions: extractBulletList(block, 'Preconditions'),
    testData: extractBulletList(block, 'Test Data'),
    actions: extractNumberedList(block, 'Actions'),
    expectedResults: extractBulletList(block, 'Expected Results'),
    outOfScope: extractBulletList(block, 'Out of Scope'),
    isOutline: headers.length > 0,
    examplesHeaders: headers,
    examplesRows: rows,
  };
}

function extractInlineValue(block, key) {
  const match = block.match(new RegExp(`\\*\\*${key}:\\*\\*\\s*(.+)`));
  return match ? match[1].trim() : '';
}

function extractInlineList(block, key) {
  return (extractInlineValue(block, key).match(/@\w[\w-]*/g) ?? []);
}

function extractBulletList(block, key) {
  const m = block.match(new RegExp(`\\*\\*${key}:\\*\\*([\\s\\S]*?)(?=\\n\\*\\*|$)`));
  if (!m) return [];
  return m[1].split('\n').map((l) => l.replace(/^\s*[-*]\s*/, '').trim()).filter(Boolean);
}

function extractNumberedList(block, key) {
  const m = block.match(new RegExp(`\\*\\*${key}:\\*\\*([\\s\\S]*?)(?=\\n\\*\\*|$)`));
  if (!m) return [];
  return m[1].split('\n').map((l) => l.replace(/^\s*\d+\.\s*/, '').trim()).filter(Boolean);
}

/**
 * Parse an optional "**Examples:**" markdown table into headers + rows. Its presence
 * marks the scenario as a Scenario Outline (Gherkin "Scenario Outline:" + "Examples:")
 * instead of a plain "Scenario:". Table syntax is a standard markdown table (header
 * row, a "---"-style separator row, then one or more data rows) — the separator row is
 * discarded since Gherkin's own Examples table has no equivalent.
 * @param {string} block - Raw scenario block text.
 * @returns {{ headers: string[], rows: string[][] }}
 */
function extractExamplesTable(block) {
  const m = block.match(/\*\*Examples:\*\*([\s\S]*?)(?=\n\*\*|$)/);
  if (!m) return { headers: [], rows: [] };
  const tableLines = m[1].split('\n').map((l) => l.trim()).filter((l) => l.startsWith('|'));
  if (tableLines.length === 0) return { headers: [], rows: [] };
  const [headerLine, ...rest] = tableLines;
  const headers = toCells(headerLine);
  const dataLines = rest.length > 0 && isSeparatorRow(rest[0]) ? rest.slice(1) : rest;
  return { headers, rows: dataLines.map(toCells) };
}

/** Split a markdown table row into trimmed cell values. */
function toCells(line) {
  return line.split('|').slice(1, -1).map((c) => c.trim());
}

/** True when every cell in a row is a header-separator (e.g. "---", ":--", "--:"). */
function isSeparatorRow(line) {
  return toCells(line).every((c) => /^:?-+:?$/.test(c));
}
