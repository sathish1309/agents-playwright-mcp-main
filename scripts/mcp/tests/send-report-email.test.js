import { test, expect } from '@playwright/test';
import { buildHtml } from '../../send-report-email.js';

const baseStats = { total: 1, passed: 1, failed: 0, skipped: 0, flaky: 0, durationMs: 1000, duration: '0m 1s' };

test.describe('send-report-email buildHtml escaping', () => {
  test('escapes suiteName before interpolating it into the <h2> heading', () => {
    const html = buildHtml({
      suiteName: '<img src=x onerror=alert(1)>',
      stats: baseStats,
      scenarios: [],
      statusColour: '#007700',
      statusLabel: 'PASSED',
      runUrl: '',
      pagesUrl: '',
    });
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  test('escapes runUrl before using it as an href attribute value', () => {
    const html = buildHtml({
      suiteName: 'Regression Tests',
      stats: baseStats,
      scenarios: [],
      statusColour: '#007700',
      statusLabel: 'PASSED',
      runUrl: '"><script>alert(1)</script>',
      pagesUrl: '',
    });
    expect(html).not.toContain('"><script>alert(1)</script>');
    expect(html).toContain('href="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"');
  });

  test('escapes pagesUrl before using it as an href attribute value', () => {
    const html = buildHtml({
      suiteName: 'Regression Tests',
      stats: baseStats,
      scenarios: [],
      statusColour: '#007700',
      statusLabel: 'PASSED',
      runUrl: '',
      pagesUrl: '"><script>alert(2)</script>',
    });
    expect(html).not.toContain('"><script>alert(2)</script>');
    expect(html).toContain('href="&quot;&gt;&lt;script&gt;alert(2)&lt;/script&gt;"');
  });

  test('rejects a javascript: URI scheme in runUrl even though it contains no HTML-special characters', () => {
    const html = buildHtml({
      suiteName: 'Regression Tests',
      stats: baseStats,
      scenarios: [],
      statusColour: '#007700',
      statusLabel: 'PASSED',
      runUrl: 'javascript:alert(1)',
      pagesUrl: '',
    });
    expect(html).not.toContain('javascript:alert(1)');
    expect(html).not.toContain('View CI Run');
  });

  test('rejects a javascript: URI scheme in pagesUrl even though it contains no HTML-special characters', () => {
    const html = buildHtml({
      suiteName: 'Regression Tests',
      stats: baseStats,
      scenarios: [],
      statusColour: '#007700',
      statusLabel: 'PASSED',
      runUrl: '',
      pagesUrl: 'javascript:alert(2)',
    });
    expect(html).not.toContain('javascript:alert(2)');
    expect(html).not.toContain('View Full HTML Report');
  });

  test('rejects a tab-obfuscated javascript: URI scheme in runUrl (embedded-control-character bypass)', () => {
    const html = buildHtml({
      suiteName: 'Regression Tests',
      stats: baseStats,
      scenarios: [],
      statusColour: '#007700',
      statusLabel: 'PASSED',
      runUrl: 'java\tscript:alert(1)',
      pagesUrl: '',
    });
    expect(html).not.toContain('script:alert(1)');
    expect(html).not.toContain('View CI Run');
  });
});
