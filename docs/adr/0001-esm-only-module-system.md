# ADR 0001: Use ESM-Only JavaScript Modules

## Status

Accepted

## Context

The framework runs on Node.js 24 LTS and `package.json` declares `"type": "module"`.
Runtime code, Playwright configuration, step definitions, fixtures, MCP tools, and helper
scripts use ESM `import`/`export` syntax as the repository default.

Mixing CommonJS and ESM would make generated step code, MCP tool imports, and shared
fixture/test-data imports harder to reason about. It would also introduce extra wrapper
code for interop and increase the chance that code works in one execution path but fails
in another.

## Decision

Keep the framework ESM-only. New JavaScript files must use ESM imports and exports unless
they are consuming a JSON file or another dependency that requires Node's supported
interop path, such as `createRequire` for JSON payload fixtures.

## Consequences

- Framework files do not use `module.exports` or `require()` as their default module
  pattern.
- Playwright, playwright-bdd, MCP server code, and repository scripts share one module
  model.
- Any exception must be local and justified by the dependency being consumed, not by
  author preference.
- Documentation and examples should show ESM syntax so generated and hand-written code
  stay aligned.
