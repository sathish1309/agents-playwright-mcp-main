/**
 * playwright.mcp.config.js — Playwright configuration for MCP tool tests.
 * These tests are NOT browser tests; they directly call MCP tool functions.
 * This config is intentionally minimal to avoid importing playwright-bdd.
 */

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.test.js',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  reporter: 'list',
});
