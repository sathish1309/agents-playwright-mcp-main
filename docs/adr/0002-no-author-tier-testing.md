# ADR 0002: Do Not Automate AEM Author-Tier Testing

## Status

Accepted

## Context

The framework's environment model is defined in `fixtures/test-data/environments.js` and
currently supports `prod-public`, `dev`, `qa`, and `stage`. Site-specific base URLs are
resolved through `fixtures/test-data/sites.js` for Solventum, Littmann, and Adobe
Learning. These targets represent public or publish-facing routes, with authentication
only where the selected tier requires it.

AEM Author is a content-management surface, not the customer-facing delivery tier this
framework validates. Author automation would require different credentials, different
selectors, different test data handling, and stronger safeguards around unpublished or
work-in-progress content.

## Decision

Do not add AEM Author-tier browser tests to this framework. Tests must target publish- or
public-facing delivery routes represented by the `TEST_ENV` and `SITE` registries.

## Consequences

- `TEST_ENV` remains limited to publish/public tiers such as `prod-public`, `dev`, `qa`,
  and `stage` unless a new publish-facing tier is deliberately added.
- Author URLs, Author credentials, and unpublished content workflows do not belong in
  scenarios, features, fixtures, or test-data files for this framework.
- If Author validation becomes necessary, it should be designed as a separate automation
  capability with its own threat model, data rules, and access controls.
