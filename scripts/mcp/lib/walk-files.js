/**
 * walk-files.js - Shared recursive directory walker for MCP tools that need to collect a
 * list of file paths matching a predicate (step files, scenario markdown, feature files,
 * consent-scan targets). Every stat call uses `throwIfNoEntry: false` so a broken symlink
 * or a file deleted mid-scan is skipped rather than aborting the whole walk with an
 * unhandled ENOENT.
 */

import { readdirSync, statSync } from 'fs';
import { join } from 'path';

/**
 * Recursively collect absolute file paths under `root` for which `filterFn` returns true.
 * Dot-directories (e.g. `.git`) and `node_modules` are always skipped. If `root` is itself
 * a file, it is tested directly against `filterFn`. If `root` does not exist (or is neither
 * a file nor a directory), returns `[]`.
 * @param {string} root - Absolute directory or file path to walk.
 * @param {(fullPath: string) => boolean} [filterFn] - Return true to include a file.
 *   Defaults to including every file.
 * @returns {string[]} Absolute paths of matching files.
 */
export function walkFiles(root, filterFn = () => true) {
  const stat = statSync(root, { throwIfNoEntry: false });
  if (!stat) return [];
  if (stat.isFile()) return filterFn(root) ? [root] : [];
  if (!stat.isDirectory()) return [];

  const out = [];
  for (const entry of readdirSync(root)) {
    if (entry.startsWith('.') || entry === 'node_modules') continue;
    const full = join(root, entry);
    const entryStat = statSync(full, { throwIfNoEntry: false });
    if (!entryStat) continue; // race-deleted between readdir and stat, or a broken symlink
    if (entryStat.isDirectory()) out.push(...walkFiles(full, filterFn));
    else if (entryStat.isFile() && filterFn(full)) out.push(full);
  }
  return out;
}
