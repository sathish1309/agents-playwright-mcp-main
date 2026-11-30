import { test, expect } from '@playwright/test';
import { escapeHtml } from '../../lib/html-escape.js';

test.describe('escapeHtml', () => {
  test('escapes angle brackets, ampersand and quotes', () => {
    expect(escapeHtml('<script>')).toBe('&lt;script&gt;');
    expect(escapeHtml('a & b')).toBe('a &amp; b');
    expect(escapeHtml('say "hi" it\'s')).toBe('say &quot;hi&quot; it&#39;s');
  });

  test('escapes ampersand before entities to avoid double-escaping bugs', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });

  test('coerces non-string input to string safely', () => {
    expect(escapeHtml(42)).toBe('42');
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});
