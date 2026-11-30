import { test, expect } from '@playwright/test';
import { tokenise, intersect, jaccard } from '../lib/similarity.js';

test.describe('similarity - shared tokenise/intersect/jaccard', () => {

  test('tokenise lowercases, strips punctuation, and drops empty tokens by default', () => {
    const tokens = tokenise('The Response, status!! should  be 404.');
    expect(tokens).toEqual(new Set(['the', 'response', 'status', 'should', 'be', '404']));
  });

  test('tokenise honours minLength (keep only words with length > minLength)', () => {
    const tokens = tokenise('a an the medical division', { minLength: 2 });
    // 'a' (1) and 'an' (2) are dropped; 'the' (3) survives on length alone - stop-word
    // filtering is a separate, orthogonal option (see the next test).
    expect(tokens).toEqual(new Set(['the', 'medical', 'division']));
  });

  test('tokenise honours a stopWords set', () => {
    const tokens = tokenise('the page is on the homepage', {
      stopWords: new Set(['the', 'is', 'on']),
    });
    expect(tokens).toEqual(new Set(['page', 'homepage']));
  });

  test('tokenise honours extraChars, preserving {placeholder} braces as one token', () => {
    const tokens = tokenise('the response status should be {int}', { extraChars: '{}' });
    expect(tokens.has('{int}')).toBe(true);
    expect(tokens.has('int')).toBe(false);
  });

  test('intersect returns only shared elements', () => {
    const result = intersect(new Set(['a', 'b', 'c']), new Set(['b', 'c', 'd']));
    expect(result).toEqual(new Set(['b', 'c']));
  });

  test('jaccard of two empty sets is 0 (not NaN)', () => {
    expect(jaccard(new Set(), new Set())).toBe(0);
  });

  test('jaccard of identical sets is 1', () => {
    const a = new Set(['x', 'y']);
    expect(jaccard(a, new Set(['x', 'y']))).toBe(1);
  });

  test('jaccard of disjoint sets is 0', () => {
    expect(jaccard(new Set(['x']), new Set(['y']))).toBe(0);
  });

  test('jaccard of partially-overlapping sets matches |intersection| / |union|', () => {
    // {a,b,c} vs {b,c,d}: intersection=2, union=4 => 0.5
    expect(jaccard(new Set(['a', 'b', 'c']), new Set(['b', 'c', 'd']))).toBe(0.5);
  });

  test(
    'tokenise escapes extraChars so regex-special characters cannot corrupt the character class',
    () => {
      // '-' and ']' are regex-special inside a character class; if extraChars were used
      // unescaped, this could throw or silently misparse instead of just adding literal chars.
      const tokens = tokenise('a-b c]d', { extraChars: '-]' });
      expect(tokens.has('a-b')).toBe(true);
      expect(tokens.has('c]d')).toBe(true);
    }
  );
});
