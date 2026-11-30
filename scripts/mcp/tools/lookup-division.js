import { MCPValidationError, ERROR_CODES, makeError } from '../lib/errors.js';
import { DIVISIONS, DIVISION_BY_KEY } from '../../../fixtures/test-data/divisions.js';

/**
 * Look up a Solventum division by key or nav label (single source of truth:
 * fixtures/test-data/divisions.js).
 * @param {{ key?: string, navLabel?: string }} options - Provide exactly one of the two.
 * @returns {{ division: object }}
 */
export async function lookupDivision({ key, navLabel }) {
  try {
    if (!key && !navLabel) {
      throw new MCPValidationError('Provide either key or navLabel.', ERROR_CODES.INVALID_INPUT, 'Example: key="medical" or navLabel="Oral care"');
    }
    const division = key
      ? (Object.hasOwn(DIVISION_BY_KEY, key) ? DIVISION_BY_KEY[key] : undefined)
      : DIVISIONS.find((d) => typeof navLabel === 'string' && d.navLabel.toLowerCase() === navLabel.toLowerCase());
    if (!division) {
      const attempted = key ? { key } : { navLabel };
      return makeError(
        ERROR_CODES.INVALID_INPUT,
        `Division not found for ${key ? `key="${key}"` : `navLabel="${navLabel}"`}`,
        `Available keys: ${DIVISIONS.map((d) => d.key).join(', ')}`,
        attempted
      );
    }
    return { division };
  } catch (err) {
    if (err instanceof MCPValidationError) return err.toJSON();
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}
