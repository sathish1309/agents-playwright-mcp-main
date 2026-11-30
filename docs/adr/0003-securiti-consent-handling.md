# ADR 0003: Handle Consent With Securiti.ai-Aware Tooling

## Status

Accepted

## Context

The framework uses Securiti.ai cookie-consent controls on browser-facing pages. The
Playwright fixture in `fixtures/consent.fixture.js` registers a locator handler for
Securiti accept buttons, and the MCP server exposes `check_securiti_consent` to prevent
regressions back to selectors for a different consent vendor.

Consent banners can block clicks, change screenshots, and alter accessibility scans.
Handling them inconsistently in individual tests would create race conditions and make
scenario authors responsible for page infrastructure that should be handled by the
framework.

## Decision

Consent handling is a framework concern. Browser tests use the shared Securiti.ai-aware
fixture and supporting visual/accessibility behavior instead of adding scenario-specific
cookie-banner steps or OneTrust-era selectors.

## Consequences

- New UI tests should rely on the shared fixture rather than hand-clicking consent
  controls in step definitions.
- Selector changes for consent handling must preserve the Securiti.ai contract and be
  checked with the MCP consent scan when relevant.
- Visual and accessibility code may hide or exclude the consent widget where that is the
  established framework behavior, but tests should not encode a separate consent flow.
