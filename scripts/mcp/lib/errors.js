/**
 * errors.js — MCPValidationError, error code constants, and the shared error-object
 * builder.
 *
 * Contract: tools throw an MCPValidationError internally for invalid input, then catch
 * at the tool boundary and RETURN the error object (via toJSON() or makeError()). Tools
 * never throw out of their exported function — they always resolve to an object shaped
 * like { error, code, advice, attempted }.
 */

export const ERROR_CODES = {
  PATH_OUTSIDE_WORKSPACE: 'PATH_OUTSIDE_WORKSPACE',
  PATH_OUTSIDE_SCOPE: 'PATH_OUTSIDE_SCOPE',
  INVALID_INPUT: 'INVALID_INPUT',
  GIT_NOT_REPO: 'GIT_NOT_REPO',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  INVALID_COMMAND: 'INVALID_COMMAND',
  INVALID_JSON: 'INVALID_JSON',
  PARSE_ERROR: 'PARSE_ERROR',
  UNHANDLED_ERROR: 'UNHANDLED_ERROR',
};

/**
 * Build a standard MCP error object. Use this for every non-throwing failure return so
 * the { error, code, advice, attempted } contract is honoured consistently.
 * @param {string} code One of ERROR_CODES.
 * @param {string} message Human-readable error message.
 * @param {string} [advice] How to fix it.
 * @param {*} [attempted] The offending input, for debugging.
 * @returns {{ error: string, code: string, advice: string, attempted: * }}
 */
export function makeError(code, message, advice = '', attempted = undefined) {
  return { error: message, code, advice, attempted };
}

/**
 * Thrown internally by MCP tools for invalid input. Always caught at the tool
 * boundary and converted to the shared error shape via toJSON() — never allowed to
 * escape a tool's exported function (see the contract note at the top of this file).
 */
export class MCPValidationError extends Error {
  constructor(message, code, advice = '', attempted = undefined) {
    super(message);
    this.name = 'MCPValidationError';
    this.code = code;
    this.advice = advice;
    this.attempted = attempted;
  }

  toJSON() {
    return { error: this.message, code: this.code, advice: this.advice, attempted: this.attempted };
  }
}
