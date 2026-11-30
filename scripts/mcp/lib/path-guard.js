/**
 * path-guard.js — Path validation for the solventum-framework MCP server.
 * assertPathInScope() is the primary gatekeeper against path traversal and
 * symlink escapes. assertFileSize() is the shared read-size cap.
 */

import { resolve, relative, sep, normalize, dirname } from 'path';
import { existsSync, realpathSync, statSync } from 'fs';
import { fileURLToPath } from 'url';
import { MCPValidationError, ERROR_CODES } from './errors.js';

// Resolve workspace root: three levels up from scripts/mcp/lib/.
// realpathSync canonicalises it so symlink comparisons below are consistent.
export const workspaceRoot = realpathSync(
  resolve(fileURLToPath(new URL('../../../', import.meta.url)))
);

// Shared read-size cap for tools that load file contents into memory.
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Windows and macOS filesystems are case-insensitive; compare accordingly.
const CASE_INSENSITIVE = process.platform === 'win32' || process.platform === 'darwin';

export const ALLOWED_ROOTS = [
  'scenarios',
  'features',
  'steps',
  'fixtures',
  'docs/diagrams',
  'playwright-report',
  'visual-baselines',
  'scripts/mcp',
].map(normalize);

/**
 * Normalise a path for case-insensitive comparison where the platform requires it.
 * @param {string} value Path string.
 * @returns {string} Comparison-ready path string.
 */
const forCompare = (value) => (CASE_INSENSITIVE ? value.toLowerCase() : value);

/**
 * Check whether a resolved absolute path sits inside the workspace root.
 * @param {string} resolvedPath Absolute path.
 * @returns {boolean} True if within the workspace.
 */
function withinWorkspace(resolvedPath) {
  const a = forCompare(resolvedPath);
  const b = forCompare(workspaceRoot);
  return a === b || a.startsWith(b + sep);
}

/**
 * Check whether a resolved absolute path falls under an allowed root.
 * @param {string} resolvedPath Absolute path.
 * @returns {boolean} True if within an allowed root.
 */
function withinAllowedRoot(resolvedPath) {
  const rel = forCompare(relative(workspaceRoot, resolvedPath));
  return ALLOWED_ROOTS.some((root) => {
    const r = forCompare(root);
    return rel === r || rel.startsWith(r + sep);
  });
}

/**
 * Resolve the real path of the nearest existing ancestor, then reattach the
 * not-yet-existing remainder. This canonicalises symlinks for files that do not
 * exist yet (e.g. generated feature/step paths) without throwing on absence.
 * @param {string} absolutePath Absolute candidate path.
 * @returns {string} Symlink-resolved absolute path.
 */
function realpathNearest(absolutePath) {
  let current = absolutePath;
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) return absolutePath;
    current = parent;
  }
  const realAncestor = realpathSync(current);
  const remainder = relative(current, absolutePath);
  return remainder ? resolve(realAncestor, remainder) : realAncestor;
}

/**
 * Assert that inputPath resolves inside the workspace and within an allowed root,
 * including after symlink resolution.
 * @param {string} inputPath Raw path from MCP tool input.
 * @returns {string} Symlink-resolved absolute path (safe to use).
 * @throws {MCPValidationError}
 */
export function assertPathInScope(inputPath) {
  const resolved = resolve(workspaceRoot, inputPath);

  if (!withinWorkspace(resolved)) {
    throw new MCPValidationError(
      `Path "${inputPath}" is outside the workspace root.`,
      ERROR_CODES.PATH_OUTSIDE_WORKSPACE,
      'Provide a path relative to the repository root.',
      inputPath
    );
  }

  if (!withinAllowedRoot(resolved)) {
    throw new MCPValidationError(
      `Path "${inputPath}" is outside the allowed scope for MCP tools.`,
      ERROR_CODES.PATH_OUTSIDE_SCOPE,
      `Allowed roots: ${ALLOWED_ROOTS.join(', ')}`,
      inputPath
    );
  }

  // Re-check after symlink resolution so a symlink inside an allowed root cannot
  // redirect file access outside the workspace or scope.
  const real = realpathNearest(resolved);
  if (!withinWorkspace(real) || !withinAllowedRoot(real)) {
    throw new MCPValidationError(
      `Path "${inputPath}" resolves through a symlink to a location outside the allowed scope.`,
      ERROR_CODES.PATH_OUTSIDE_SCOPE,
      `Allowed roots: ${ALLOWED_ROOTS.join(', ')}`,
      inputPath
    );
  }

  return real;
}

/**
 * Assert that a file exists at resolvedPath.
 * @param {string} resolvedPath Absolute path already validated by assertPathInScope.
 * @throws {MCPValidationError}
 */
export function assertFileExists(resolvedPath) {
  if (!existsSync(resolvedPath)) {
    throw new MCPValidationError(
      `File not found: "${resolvedPath}"`,
      ERROR_CODES.FILE_NOT_FOUND,
      'Check the path and ensure the file exists.',
      resolvedPath
    );
  }
}

/**
 * Assert that a file does not exceed the read-size cap.
 * @param {string} resolvedPath Absolute path already validated by assertPathInScope.
 * @param {number} [maxBytes] Maximum permitted size in bytes.
 * @throws {MCPValidationError}
 */
export function assertFileSize(resolvedPath, maxBytes = MAX_FILE_SIZE) {
  if (statSync(resolvedPath).size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    throw new MCPValidationError(
      `File exceeds ${mb} MB.`,
      ERROR_CODES.FILE_TOO_LARGE,
      'Split the file or scan a smaller section.',
      resolvedPath
    );
  }
}
