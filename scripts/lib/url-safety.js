/**
 * url-safety.js
 * Guards against dangerous URI schemes (e.g. `javascript:`, `data:`, `vbscript:`) being
 * embedded in an `href` attribute. HTML-entity escaping alone does not neutralize this -
 * a scheme like `javascript:alert(1)` contains no HTML-special characters, so it passes
 * through `escapeHtml()` unchanged and still executes on click. Use alongside (not
 * instead of) `escapeHtml()`: sanitize the scheme first, then entity-escape the result.
 */

const SAFE_SCHEME_PATTERN = /^https?:$/i;
const SCHEME_PATTERN = /^([a-zA-Z][a-zA-Z\d+\-.]*):/;

/**
 * Returns the URL unchanged (after stripping embedded C0 control characters) if it has no
 * scheme (a relative reference, which cannot carry a dangerous scheme) or has an http(s)
 * scheme; otherwise returns an empty string.
 *
 * Per the WHATWG URL Standard's basic URL parser, ASCII C0 control characters (U+0000
 * through U+001F, which includes tab, CR, and LF) are stripped from the string before
 * scheme resolution - browsers do this too, so a scheme like "\x01javascript:" is still
 * executed as "javascript:" when the control character is leading. Strip the full C0
 * range here first (a strictly safe superset - no legitimate URL needs one) so scheme
 * detection can't be defeated by a leading control character disguising a dangerous scheme.
 * @param {unknown} value - Any value; coerced to string (null/undefined => '').
 * @returns {string} The normalized URL if safe, otherwise an empty string.
 */
export function sanitizeUrl(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (str === '') return '';

  // eslint-disable-next-line no-control-regex -- intentional: strips the WHATWG C0 control range
  const normalized = str.replace(/[\u0000-\u001F]/g, '').trim();
  if (normalized === '') return '';

  const match = SCHEME_PATTERN.exec(normalized);
  if (!match) return normalized;

  return SAFE_SCHEME_PATTERN.test(`${match[1]}:`) ? normalized : '';
}
