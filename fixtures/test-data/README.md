# Test Data Registry

`fixtures/test-data/` is the framework's single source of truth for non-secret values
used by scenarios, step definitions, MCP tools, and lint rules. Scenario files and step
definitions should reference these registries instead of hardcoding SKUs, site URLs,
division names, search terms, tags, or API service metadata.

Secrets never belong in this directory. Keep credential values in local `.env` files,
GitHub Actions secrets, or another approved secret store; commit only the environment
variable names and safe fallbacks that make tests understandable.

## File Inventory

| File | Purpose | Primary consumers |
|---|---|---|
| `acdl-pages.js` | ACDL field expectations keyed by site and page label. | Tag-validation steps and ACDL assertions. |
| `api-services.js` | Registry for simple API-key services that can use `ApiKeyClient`. | `steps/api/clients/ApiKeyClient.js`, API service documentation. |
| `api-test-data/algolia-test-data.js` | Algolia object/index data for the MuleSoft-to-Algolia asset exclusion contract. | `steps/api/mulesoft-algolia-asset-exclusion-without-pim.steps.js`. |
| `api-test-data/mulesoft-payloads.json` | Binary malformed webhook payload fixture for MuleSoft negative contract testing. | `steps/api/mulesoft-product-malformed-webhook-validation.steps.js`. |
| `divisions.js` | The five Solventum divisions, navigation labels, and canonical slugs. | Navigation steps, response assertions, MCP `lookup_division`. |
| `environments.js` | `TEST_ENV` registry, MuleSoft base URL defaults, auth flags, and capture policies. | Playwright config, scenario linter, MCP `validate_environment`, site resolution. |
| `littmann-urls.js` | Littmann-specific relative paths and page-label resolver. | Site-aware navigation steps when `SITE=littmann`. |
| `navigation.js` | Division sub-navigation labels and site-aware PLP entry labels. | Navigation and PLP page steps. |
| `plp-filters.js` | Per-site product-listing-page filter labels and values. | Multisite PLP filtering smoke tests. |
| `search-terms.js` | Search queries, resource-library search config, pagination config, facet config, and query-prefill expectations. | Search, resource library, pagination, sort, and facet scenarios. |
| `sites.js` | `SITE` registry and per-site/per-tier base URL resolution. | Playwright config, multi-site runner, navigation steps, MCP `validate_environment`. |
| `skus.js` | Environment-aware API/product SKU values plus PDP navigation SKU fallbacks. | API tests, PDP navigation steps, MCP `lookup_test_data`. |
| `tags.js` | Allowlist for all supported Gherkin tags. | `scripts/lint-scenarios.js` and scenario authoring guidance. |
| `urls.js` | Solventum relative URL paths and page-label resolver. | Site-aware navigation steps when `SITE=solventum`. |

## Ownership

| Area | Owner / custodian | Responsibility |
|---|---|---|
| Registry structure and validation rules | Framework maintainers | Keep schemas, exports, linter/MCP consumers, and docs aligned. |
| Environment URLs and API credential names | Framework maintainers with CI/secret owners | Maintain env var names and non-secret defaults; keep actual secrets outside the repo. |
| Business values such as SKUs, divisions, filters, search terms, and expected ACDL fields | Test-data supplier and QE/business reviewers | Provide current, non-sensitive values and confirm when values are retired or replaced. |
| Scenario usage | Scenario authors and reviewers | Reuse centralized data and request registry updates instead of hardcoding values. |

Named supplier ownership is not encoded in this branch. Until a named handoff agreement is
added, treat the role-based responsibilities above as the source of truth and confirm
business-owned values during PR review.

## Handoff Process

New test data (SKUs, products) is handed to the framework team using the CSV template in
`templates/handoff-template.csv`. `templates/README.md` documents every column and its
valid values, including the division names from `divisions.js` and the environment tier
keys from `environments.js`.

The template defines the handoff **format only**. A formal agreement with a named data
supplier and the first real data handoff are still outstanding, so the request-driven
process below remains in force in the meantime:

1. Open a framework issue or ticket for any requested data change.
2. Identify the affected registry file and the scenarios or steps that consume it.
3. Provide non-secret values only. Put credentials in approved secret storage and expose
   only the variable names here or in `.env.example`.
4. Update the relevant fixture file and any README/API catalogue references in the same
   PR.
5. Run `npm run lint`, `npm run lint:scenarios`, and the narrow test command for the
   affected scenario family.

## Adding or Retiring a SKU

SKU-like product identifiers live in `skus.js`. The current pattern is an
environment-keyed object with env-var overrides and safe fallback values:

- `SKUS['prod-public' | 'dev' | 'qa' | 'stage']` holds API/service SKU values such as
  `woundCare` and `akeneo`.
- Tier-specific overrides such as `ALGOLIA_TEST_SKU_QA` or `AKENEO_TEST_SKU_STAGE` take
  precedence over the shared value for that service.
- Shared service overrides such as `ALGOLIA_TEST_SKU` and `AKENEO_TEST_SKU` take
  precedence over the committed fallback.
- `CURRENT_SKUS` selects the active tier from `ENV_NAME`.
- `PDP_NAVIGATION_SKUS` stores site-keyed PDP navigation IDs for Solventum and Littmann.

To add or replace a SKU, update the smallest matching entry in `skus.js`, add any new env
var name to `.env.example` and CI workflow `env` blocks, and update only the scenarios or
steps that need the new key. To retire a SKU, remove unused keys only after confirming no
scenario, step, MCP lookup, or external runbook still references them.

## Adding a New Test-Data File

1. Keep the file under `fixtures/test-data/` and export named constants or small resolver
   functions.
2. Prefer lookup keys such as site, environment, page label, service, or business term
   over raw values in scenarios.
3. Throw clear errors when a requested key is unknown; include the known keys in the
   message.
4. Wire the file into MCP `lookup_test_data` only when authors need to query it directly.
5. Add a row to this README so future authors know where the data lives.
