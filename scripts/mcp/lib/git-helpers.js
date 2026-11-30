/**
 * git-helpers.js — Allowlisted git command runners (no shell).
 */

import { execFile } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';
import { join } from 'path';
import { workspaceRoot } from './path-guard.js';
import { MCPValidationError, ERROR_CODES } from './errors.js';

const execFileAsync = promisify(execFile);

const ALLOWED_GIT_ARGS = [
  ['diff', '--cached', '--name-only'],
  ['status', '--porcelain'],
];

/**
 * Run an allowlisted git command (no shell) and return its stdout.
 * @param {string[]} args - Argument list; must exactly match one entry in
 *   ALLOWED_GIT_ARGS.
 * @returns {Promise<string>} Command stdout.
 * @throws {MCPValidationError} If the workspace is not a git repo, or args are not on
 *   the allowlist.
 */
export async function runGitCommand(args) {
  if (!existsSync(join(workspaceRoot, '.git'))) {
    throw new MCPValidationError('Workspace is not a git repository.', ERROR_CODES.GIT_NOT_REPO, 'Run this tool from inside a git repository.', args);
  }

  const allowed = ALLOWED_GIT_ARGS.some(
    (a) => a.length === args.length && a.every((v, i) => v === args[i])
  );

  if (!allowed) {
    throw new MCPValidationError(
      `Git command not on the allowlist: git ${args.join(' ')}`,
      ERROR_CODES.INVALID_COMMAND,
      `Allowed: ${ALLOWED_GIT_ARGS.map((a) => 'git ' + a.join(' ')).join(', ')}`,
      args
    );
  }

  const { stdout } = await execFileAsync('git', args, { cwd: workspaceRoot, timeout: 10000 });
  return stdout;
}
