import { test, expect } from '@playwright/test';
import { sanitizeUrl } from '../../lib/url-safety.js';

test.describe('sanitizeUrl', () => {
  test('passes through http(s) URLs unchanged', () => {
    expect(sanitizeUrl('https://github.com/org/repo/actions/runs/123')).toBe(
      'https://github.com/org/repo/actions/runs/123'
    );
    expect(sanitizeUrl('http://example.com')).toBe('http://example.com');
  });

  test('rejects javascript: URIs, returning an empty string', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('JavaScript:alert(1)')).toBe('');
  });

  test('rejects a javascript: URI even when C0 control characters are embedded inside or before the scheme name', () => {
    expect(sanitizeUrl('java\tscript:alert(1)')).toBe('');
    expect(sanitizeUrl('java\rscript:alert(1)')).toBe('');
    expect(sanitizeUrl('java\nscript:alert(1)')).toBe('');
    expect(sanitizeUrl('\x00javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('\x01javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('java\x08script:alert(1)')).toBe('');
    expect(sanitizeUrl('java\x0Escript:alert(1)')).toBe('');
    expect(sanitizeUrl('java\x1Fscript:alert(1)')).toBe('');
  });

  test('rejects data: and other non-http(s) schemes', () => {
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeUrl('vbscript:msgbox(1)')).toBe('');
    expect(sanitizeUrl('mailto:foo@example.com')).toBe('');
  });

  test('treats a scheme-less (relative) reference as safe and passes it through', () => {
    expect(sanitizeUrl('reports/index.html')).toBe('reports/index.html');
  });

  test('coerces null/undefined/empty to an empty string', () => {
    expect(sanitizeUrl(null)).toBe('');
    expect(sanitizeUrl(undefined)).toBe('');
    expect(sanitizeUrl('')).toBe('');
  });
});
