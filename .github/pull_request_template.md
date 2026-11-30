<!-- See CONTRIBUTING.md for the full standards. -->

## Summary

<!-- What does this PR change and why? Link the ticket. -->

Ticket: MARTECH-XXXX

## Checklist

- [ ] Branch name follows `<prefix>/<TICKET>-<kebab-description>` (feature/hotfix/release/chore/docs)
- [ ] Target branch is `develop` (or `main` only for release/hotfix)
- [ ] `npm run lint && npm run lint:scenarios` pass locally
- [ ] No PNG baselines committed outside Docker
- [ ] No edits to `playwright.config.js`, `fixtures/`, or `.github/workflows/` unless this is a deliberate framework/CI change
- [ ] At least one reviewer requested (author cannot self-approve)
