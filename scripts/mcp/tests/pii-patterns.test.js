import { test, expect } from '@playwright/test';
import { scrubText, PII_PATTERNS } from '../../pii-patterns.js';

test.describe('PII scrubbing patterns', () => {
  test('redacts Playwright trace header name/value pairs (authorization)', () => {
    const traceLine = '{"name":"authorization","value":"Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig"}';
    const scrubbed = scrubText(traceLine);
    expect(scrubbed).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(scrubbed).toContain('[REDACTED-HEADER]');
  });

  test('redacts Playwright trace cookie header name/value pairs', () => {
    const traceLine = '{"name":"cookie","value":"sessionid=abcdef123456; other=1"}';
    const scrubbed = scrubText(traceLine);
    expect(scrubbed).not.toContain('sessionid=abcdef123456');
    expect(scrubbed).toContain('[REDACTED-HEADER]');
  });

  test('redacts raw Authorization header form', () => {
    const raw = 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payloadpart.signature';
    const scrubbed = scrubText(raw);
    expect(scrubbed).not.toContain('eyJhbGciOiJIUzI1NiJ9');
  });

  test('redacts international (E.164) phone numbers', () => {
    const scrubbed = scrubText('Call +44 20 7946 0958 for support');
    expect(scrubbed).toContain('[REDACTED-PHONE]');
    expect(scrubbed).not.toContain('7946');
  });

  test('redacts space-separated SSN', () => {
    const scrubbed = scrubText('SSN 123 45 6789 on file');
    expect(scrubbed).toContain('[REDACTED-SSN]');
    expect(scrubbed).not.toContain('123 45 6789');
  });

  test('still redacts dash-separated SSN and JSON token keys (no regression)', () => {
    expect(scrubText('123-45-6789')).toContain('[REDACTED-SSN]');
    expect(scrubText('"access_token": "abcdefgh12345"')).toContain('[REDACTED-TOKEN]');
  });

  test('bare 9-digit runs are intentionally NOT redacted (order IDs, timestamps)', () => {
    expect(scrubText('order 123456789')).toBe('order 123456789');
  });

  test('redacts space/dash-formatted card numbers', () => {
    expect(scrubText('4111 1111 1111 1111')).toContain('[REDACTED-CARD]');
    expect(scrubText('4111-1111-1111-1111')).toContain('[REDACTED-CARD]');
  });

  test('bare 13-16 digit runs are intentionally NOT redacted as cards (timestamps, order IDs)', () => {
    // Playwright results.json epoch-millisecond timestamps are 13 bare digits; redacting
    // them here would replace a JSON number with an unquoted string, corrupting the JSON.
    expect(scrubText('"time": 1755607783123')).toBe('"time": 1755607783123');
  });

  test('redacts raw Proxy-Authorization header form', () => {
    const scrubbed = scrubText('Proxy-Authorization: Basic dXNlcjpwYXNzd29yZA==');
    expect(scrubbed).not.toContain('dXNlcjpwYXNzd29yZA');
    expect(scrubbed).toContain('[REDACTED-HEADER]');
  });

  test('redacts raw Set-Cookie header form', () => {
    const scrubbed = scrubText('Set-Cookie: sessionid=abcdef123456');
    expect(scrubbed).not.toContain('abcdef123456');
    expect(scrubbed).toContain('[REDACTED-HEADER]');
  });

  test('raw Authorization redaction preserves adjacent header metadata after semicolon', () => {
    const raw = 'Set-Cookie: id=abcdef123456; Expires=Wed, 21 Oct 2025 07:28:00 GMT';
    const scrubbed = scrubText(raw);
    expect(scrubbed).not.toContain('id=abcdef123456');
    expect(scrubbed).toContain('Expires=Wed, 21 Oct 2025 07:28:00 GMT');
  });

  test('scrubText applied twice is idempotent (stateful /g regex reset)', () => {
    const input = '{"name":"authorization","value":"Bearer eyJhbGciOiJIUzI1NiJ9.a.b"}';
    expect(scrubText(input)).toBe(scrubText(input));
  });

  test('PII_PATTERNS remains an array of { pattern, replacement }', () => {
    expect(Array.isArray(PII_PATTERNS)).toBe(true);
    for (const p of PII_PATTERNS) {
      expect(p.pattern).toBeInstanceOf(RegExp);
      expect(typeof p.replacement).toBe('string');
    }
  });
});
