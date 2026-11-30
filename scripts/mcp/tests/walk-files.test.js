import { test, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { walkFiles } from '../lib/walk-files.js';

let dir;

test.describe('walk-files - shared recursive directory walker', () => {

  test.beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'walk-files-test-'));
  });

  test.afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  test('recursively collects files matching the filter, across nested subdirectories', () => {
    mkdirSync(join(dir, 'sub', 'deeper'), { recursive: true });
    writeFileSync(join(dir, 'a.steps.js'), '');
    writeFileSync(join(dir, 'b.txt'), '');
    writeFileSync(join(dir, 'sub', 'c.steps.js'), '');
    writeFileSync(join(dir, 'sub', 'deeper', 'd.steps.js'), '');

    const found = walkFiles(dir, (f) => f.endsWith('.steps.js'));
    expect(found).toHaveLength(3);
    expect(found.every((f) => f.endsWith('.steps.js'))).toBe(true);
  });

  test('defaults to including every file when no filter is given', () => {
    writeFileSync(join(dir, 'a.txt'), '');
    writeFileSync(join(dir, 'b.md'), '');
    const found = walkFiles(dir);
    expect(found).toHaveLength(2);
  });

  test('skips node_modules and dot-directories', () => {
    mkdirSync(join(dir, 'node_modules'));
    mkdirSync(join(dir, '.hidden'));
    writeFileSync(join(dir, 'node_modules', 'nope.js'), '');
    writeFileSync(join(dir, '.hidden', 'nope.js'), '');
    writeFileSync(join(dir, 'yes.js'), '');

    const found = walkFiles(dir, (f) => f.endsWith('.js'));
    expect(found).toEqual([join(dir, 'yes.js')]);
  });

  test('returns [] for a directory that does not exist (no throw)', () => {
    expect(walkFiles(join(dir, 'does-not-exist'))).toEqual([]);
  });

  test('treats a single-file root as the one candidate, tested against filterFn', () => {
    const file = join(dir, 'only.md');
    writeFileSync(file, '');
    expect(walkFiles(file, (f) => f.endsWith('.md'))).toEqual([file]);
    expect(walkFiles(file, (f) => f.endsWith('.js'))).toEqual([]);
  });
});
