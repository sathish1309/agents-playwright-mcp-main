/**
 * pii-patterns.js
 *
 * Single source of truth for PII regex patterns.
 * Used by scrub-artifacts.js and pii-mask.fixture.js.
 * The security team can review and extend this file without touching test code.
 */

export const PII_PATTERNS = [
  { pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, replacement: '[REDACTED-EMAIL]' },
  // North-American phone numbers.
  { pattern: /\b(\+1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, replacement: '[REDACTED-PHONE]' },
  // International (E.164-ish) numbers: + country code then 6-14 further digits with separators.
  { pattern: /\+\d{1,3}[-.\s]?\(?\d{1,4}\)?(?:[-.\s]?\d{2,4}){2,4}\b/g, replacement: '[REDACTED-PHONE]' },
  // SSN: dash-, space-, or dot-separated. Bare 9-digit runs are intentionally NOT matched to
  // avoid redacting timestamps/order IDs; formatted forms are the realistic leak vector.
  { pattern: /\b\d{3}[-.\s]\d{2}[-.\s]\d{4}\b/g, replacement: '[REDACTED-SSN]' },
  // Card numbers: only matches space/dash-formatted groupings (Visa/MC/Discover 4-4-4-4,
  // Amex 4-6-5). Bare/unformatted 13-16 digit runs are intentionally NOT matched (mirrors
  // the SSN rule above) — in this codebase's results.json and trace payloads, an
  // unformatted digit run of that length is overwhelmingly an epoch timestamp, order ID,
  // or trace ID, and redacting it unquoted turns valid JSON numbers into invalid JSON.
  { pattern: /\b\d{4}[ -]\d{6}[ -]\d{5}\b/g, replacement: '[REDACTED-CARD]' },
  { pattern: /\b\d{4}(?:[ -]\d{4}){2,3}\b/g, replacement: '[REDACTED-CARD]' },
  // Secret values expressed as JSON object keys (e.g. response bodies).
  { pattern: /"(Authorization|access_token|id_token|refresh_token)":\s*"[^"]{8,}"/gi, replacement: '"$1":"[REDACTED-TOKEN]"' },
  { pattern: /"(api[_-]?key|apikey|x-api-key|access[_-]?key)":\s*"[^"]{8,}"/gi, replacement: '"$1":"[REDACTED-APIKEY]"' },
  // Playwright trace header name/value pairs: {"name":"authorization","value":"..."}.
  { pattern: /("name"\s*:\s*"(?:authorization|proxy-authorization|cookie|set-cookie|x-api-key|api[_-]?key)"\s*,\s*"value"\s*:\s*")[^"]{8,}"/gi, replacement: '$1[REDACTED-HEADER]"' },
  // Raw HTTP header lines. Terminator excludes ';' so cookie attributes (Expires=..., Path=...) are preserved.
  // 4096-char cap prevents catastrophic backtracking on pathological input.
  { pattern: /\b(Authorization|Proxy-Authorization)\s*:\s*[^\r\n";]{8,4096}/gi, replacement: '$1: [REDACTED-HEADER]' },
  { pattern: /\b(Set-Cookie|Cookie)\s*:\s*[^\r\n";]{8,4096}/gi, replacement: '$1: [REDACTED-HEADER]' },
  // Cookie value inside quoted JSON form (retained from prior version).
  { pattern: /("?Cookie"?\s*[:=]\s*")[^";\n]{8,}/gi, replacement: '$1[REDACTED-COOKIE]' },
];

/**
 * Apply every PII pattern to a string, resetting each stateful /g regex first.
 * @param {string} content - Text to scrub.
 * @returns {string} Scrubbed text.
 */
export function scrubText(content) {
  let result = content;
  for (const { pattern, replacement } of PII_PATTERNS) {
    pattern.lastIndex = 0;
    result = result.replace(pattern, replacement);
  }
  return result;
}
