import { readFileSync, statSync } from 'fs';
import { join, extname, relative } from 'path';
import {
  assertPathInScope,
  workspaceRoot,
  MAX_FILE_SIZE,
  ALLOWED_ROOTS,
} from '../lib/path-guard.js';
import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import { walkFiles } from '../lib/walk-files.js';

const ONETRUST_PATTERNS = [/onetrust/i, /OneTrust/];
const SCAN_EXTS = new Set(['.js', '.ts', '.md', '.css', '.yml', '.yaml']);

function scanFile(filePath, onetrustReferences, cleanSelectorFiles) {
  // Skip oversized files to bound memory when walking many files.
  try {
    if (statSync(filePath).size > MAX_FILE_SIZE) return;
  } catch {
    return; // skip unstattable files
  }
  let lines;
  try {
    lines = readFileSync(filePath, 'utf-8').split('\n');
  } catch {
    return; // skip unreadable files
  }
  let found = false;
  lines.forEach((line, i) => {
    if (ONETRUST_PATTERNS.some((p) => p.test(line))) {
      onetrustReferences.push({
        file: relative(workspaceRoot, filePath),
        line: i + 1,
        text: line.trim().slice(0, 120),
      });
      found = true;
    }
  });
  if (
    !found &&
    (filePath.includes('fixture') || filePath.includes('step') || filePath.includes('css'))
  ) {
    cleanSelectorFiles.push(relative(workspaceRoot, filePath));
  }
}

/**
 * Scan for lingering OneTrust/Securiti consent-banner references after the I13
 * migration. With no `path`, scans every MCP-allowed root (never the whole workspace).
 * With `path`, scans only that file or directory (validated by assertPathInScope).
 * @param {{ path?: string }} [options]
 * @returns {{ onetrustReferences: Array<{ file: string, line: number, text: string }>, cleanSelectorFiles: string[] }}
 */
export async function checkSecuritiConsent({ path } = {}) {
  try {
    // No explicit path: scan every MCP-allowed root instead of the whole workspace, so
    // this tool cannot read files outside the same guard every other tool enforces (I13).
    const targets = path && path.trim() !== ''
      ? [assertPathInScope(path)]
      : ALLOWED_ROOTS.map((root) => join(workspaceRoot, root));
    const onetrustReferences = [];
    const cleanSelectorFiles = [];

    for (const target of targets) {
      for (const file of walkFiles(target, (f) => SCAN_EXTS.has(extname(f)))) {
        try {
          scanFile(file, onetrustReferences, cleanSelectorFiles);
        } catch {
          /* skip unreadable/race-deleted file */
        }
      }
    }

    return { onetrustReferences, cleanSelectorFiles };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}
