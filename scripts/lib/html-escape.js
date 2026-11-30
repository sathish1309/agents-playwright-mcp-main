/**
 * html-escape.js
 * Escapes a value for safe interpolation into HTML text/attribute content.
 */

/**
 * Escape HTML-significant characters. Ampersand is escaped first so existing
 * entity-like sequences are not corrupted.
 * @param {unknown} value - Any value; coerced to string (null/undefined => '').
 * @returns {string} HTML-escaped string.
 */
export function escapeHtml(value) {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
