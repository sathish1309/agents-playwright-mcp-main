# API Service Catalogue

This catalogue lists backend API services that are wired into the framework through
committed features, step definitions, reusable clients, fixtures, or test-data registries.
It intentionally distinguishes live scenario coverage from credential placeholders that
exist for future work.

## Integrated Services

| Service / surface | Owning files | Auth method | Base URL pattern | Credential/config env vars | Current coverage |
|---|---|---|---|---|---|
| MuleSoft product webhook (`POST /api/v1/products`) | `features/api/mulesoft-product-malformed-webhook-validation.feature`, `steps/api/mulesoft-product-malformed-webhook-validation.steps.js`, `fixtures/test-data/api-test-data/mulesoft-payloads.json` | The current malformed-payload negative test sends no API key; the step notes this webhook endpoint is unauthenticated for that contract. | `MULESOFT_BASE_URL` plus `/api/v1/products`; `fixtures/test-data/environments.js` defaults the shared MuleSoft public base to `https://demowebshop.tricentis.com` when `MULESOFT_BASE_URL` is unset. | `MULESOFT_BASE_URL` | Live API feature: `@api @contract @regression @requires-api @smoke @uses-synthetic-data @data-discipline`; not skipped or stubbed. |
| MuleSoft DAM asset metadata (`POST /api/v1/assets/metadata`) | `features/api/dam-mulesoft-asset-metadata-auth-validation.feature`, `steps/api/dam-mulesoft-asset-metadata-auth-validation.steps.js` | Bearer-token protected endpoint, currently covered by rejection tests for missing and invalid `Authorization` headers. | `MULESOFT_DAM_BASE_URL` plus `/api/v1/assets/metadata`. | `MULESOFT_DAM_BASE_URL`; no valid bearer credential is read by the current negative tests. | Live API feature: two `@api @contract @regression @requires-api @smoke @uses-synthetic-data @data-discipline` scenarios; not skipped or stubbed. |
| MuleSoft API-key registry entry | `fixtures/test-data/api-services.js`, `steps/api/clients/ApiKeyClient.js` | `x-api-key` header added by `ApiKeyClient` when a caller uses the `mulesoft` service key. | Base URL read from `MULESOFT_BASE_URL`. | `MULESOFT_BASE_URL`, `MULESOFT_API_KEY` | Reusable client wiring exists; no committed feature currently imports `ApiKeyClient` for this service. |
| Algolia product index/object lookup | `features/api/mulesoft-algolia-asset-exclusion-without-pim.feature`, `steps/api/mulesoft-algolia-asset-exclusion-without-pim.steps.js`, `fixtures/test-data/api-test-data/algolia-test-data.js` | Algolia request headers: `X-Algolia-Application-Id` and `X-Algolia-API-Key`. | `https://${ALGOLIA_APP_ID}-dsn.algolia.net/1/indexes/${ALGOLIA_INDEX_NAME}/{objectId}`. | `ALGOLIA_APP_ID`, `ALGOLIA_API_KEY`, `ALGOLIA_INDEX_NAME`; SKU-style overrides also exist as `ALGOLIA_TEST_SKU`, `ALGOLIA_TEST_SKU_DEV`, `ALGOLIA_TEST_SKU_QA`, `ALGOLIA_TEST_SKU_STAGE`. | Live API feature: `@api @contract @regression @requires-api @smoke @uses-synthetic-data @data-discipline`; not skipped or stubbed. |
| Algolia query client / API-key registry entry | `steps/api/clients/AlgoliaClient.js`, `fixtures/test-data/api-services.js`, `steps/api/clients/ApiKeyClient.js` | `AlgoliaClient` uses `X-Algolia-Application-Id` and `X-Algolia-API-Key`; the generic registry entry uses `x-algolia-api-key`. | `AlgoliaClient` derives `https://${ALGOLIA_APP_ID}-dsn.algolia.net/1/indexes/${index}/query`; the generic registry reads `ALGOLIA_BASE_URL`. | `ALGOLIA_APP_ID`, `ALGOLIA_API_KEY`, `ALGOLIA_INDEX_NAME`, `ALGOLIA_BASE_URL` | Reusable client/registry wiring exists; current committed feature uses direct request logic rather than these reusable client classes. |
| Okta token endpoint | `steps/api/clients/OktaClient.js` | OAuth client credentials posted as `application/x-www-form-urlencoded`; token scope is `openid`. | `https://${OKTA_DOMAIN}/oauth2/default/v1/token`. | `OKTA_DOMAIN`, `OKTA_CLIENT_ID`, `OKTA_CLIENT_SECRET` | Reusable client exists; no committed `features/api/` scenario currently exercises Okta. |
| Akeneo PIM API | `steps/api/clients/AkeneoClient.js`, `scripts/mcp/tests/akeneo-client.test.js` | OAuth client credentials JSON token request, then bearer-authenticated GETs. | Token: `${AKENEO_BASE_URL}/api/oauth/v1/token`; API reads use `${AKENEO_BASE_URL}${path}`. | `AKENEO_BASE_URL`, `AKENEO_CLIENT_ID`, `AKENEO_CLIENT_SECRET`; SKU-style overrides also exist as `AKENEO_TEST_SKU`, `AKENEO_TEST_SKU_DEV`, `AKENEO_TEST_SKU_QA`, `AKENEO_TEST_SKU_STAGE`. | Reusable client exists and has MCP-side auth-failure guard tests; no committed `features/api/` scenario currently exercises Akeneo. |

## Credential Placeholders Not Yet Integrated

`.env.example`, `.github/workflows/api.yml`, and `.github/workflows/regression.yml` also
list `CDMS_BASE_URL`/`CDMS_API_KEY`, `DATA_HUB_BASE_URL`/`DATA_HUB_API_KEY`, and
`REGULATORY_DB_BASE_URL`/`REGULATORY_DB_API_KEY`. Those are credential placeholders for
future API work in this repository: there is no committed service registry entry, client
class, step definition, or feature file for CDMS, Data Hub, or Regulatory DB on this
branch.

## Architecture Notes

- API features use the dedicated `steps/api/fixtures.js` BDD test instance, which extends
  `playwright-bdd` and provides an `apiState` holder around Playwright's `request`
  fixture. API tests do not launch browser fixtures.
- `fixtures/test-data/api-services.js` is only the registry for simple API-key services.
  OAuth and service-specific flows live in dedicated client classes or step files.
- Environment-tier selection is still controlled by `TEST_ENV`; tier-specific MuleSoft
  URL values are defined in `fixtures/test-data/environments.js` as `MULESOFT_DEV_URL`,
  `MULESOFT_QA_URL`, and `MULESOFT_STAGE_URL`, with `MULESOFT_BASE_URL` as the public
  default.
- API scenarios should continue using `@requires-api`, `@uses-synthetic-data` or
  `@uses-real-data`, and `@data-discipline` where the scenario handles governed data or
  environment-backed credentials.

## Adding a New API Service

1. Add centralized non-secret test data under `fixtures/test-data/`, and add any required
   environment variable names to `.env.example` and CI workflow `env` blocks.
2. For simple API-key services, add an entry to `API_KEY_SERVICES` in
   `fixtures/test-data/api-services.js`; for OAuth or service-specific flows, create a
   dedicated client under `steps/api/clients/`.
3. Add scenario Markdown under `scenarios/api/`, generate or update the matching feature
   under `features/api/`, and keep step definitions under `steps/api/`.
4. Tag scenarios with the API and data-governance tags required by
   `fixtures/test-data/tags.js` and `scripts/lint-scenarios.js`.
5. Run `npm run lint`, `npm run lint:scenarios`, and the narrow API test command for the
   new feature before opening a PR.
