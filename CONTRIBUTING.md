# Contributing

This repository follows the MARTECH engineering standards. The rules below are
enforced by GitHub branch protection (see `docs/github-setup.md`) — this document
is the human-readable source of truth for how we branch, name, build, and review.

## Branching model

Integration branch is **`develop`**. Production branch is **`main`**. Never commit
directly to either — all changes land via pull request.

| Prefix | Use for | Example |
| ------ | ------- | ------- |
| `feature/` | New work tied to a ticket | `feature/MARTECH-1234-add-visual-baseline` |
| `hotfix/`  | Urgent production fix tied to a ticket | `hotfix/MARTECH-1290-fix-smtp-timeout` |
| `release/` | Release stabilization | `release/2026.07` |

Maintenance work without a ticket (repo chores, docs) uses `chore/<description>` or
`docs/<description>` following the same naming rules.

### Branch naming rules

- **kebab-case and lowercase** for the description (`add-visual-baseline`, not `Add_Visual_Baseline`).
- Ticket key stays **uppercase**: `MARTECH-1234`.
- Format: `<prefix>/<TICKET>-<short-kebab-description>`.
- No direct commits to `develop` or `main`.

## CI/CD conventions

- All workflows live in **`.github/workflows`** with **kebab-case filenames**
  (`smoke.yml`, `visual.yml`, `regression.yml`, `pages.yml`).
- **Fast PR checks:** the smoke workflow runs on every PR to `develop`/`main` and
  gates the merge — keep it fast.
- **Broader runs happen post-merge / on a schedule:** regression and visual
  regression run on cron (and `workflow_dispatch`), not on every PR.
- Jobs run on the **`arc-martech-dev`** self-hosted runner for network consistency
  with internal endpoints. All four workflows (`smoke.yml`, `visual.yml`,
  `regression.yml`, `pages.yml`) declare `runs-on: arc-martech-dev` — confirm the
  runner set supports the Docker `container:` image the workflows use
  (`mcr.microsoft.com/playwright:...`) before relying on it; see
  `docs/github-setup.md`.

## PR & promotion flow

We use the same branch topology as the application teams, **adapted for a test
framework** — this repository is not deployed to environments; instead its suites
**run against** a configurable target environment.

1. Raise PRs from `feature/*` branches into **`develop`**.
2. On merge to `develop`, the smoke suite runs against the pipeline's configured
  target environment (default **stage**) for post-merge validation.
3. After validation, raise a PR from **`develop` → `main`**.
4. **`main`** is the stable/released framework revision.

### Test environments

The target environment is **not tied to the branch** — it is a pipeline
configuration. The default is **stage**; the automation can also be configured to run
against **dev**, **qa**, or **prod**. On a merge, the smoke run simply defers to
whatever target the pipeline is configured for.

Selection is driven by the `BASE_URL` / `TEST_ENV` variables (set in GitHub, or
overridden per run), never hardcoded in the repo. See `docs/github-setup.md`.

As of the multi-site work, a run also targets a specific brand/site via the `SITE`
variable (defaulting to `solventum`). `fixtures/test-data/sites.js` (per-site base URLs)
and `fixtures/test-data/littmann-urls.js` (Littmann's relative paths) are the single
sources of truth for the multi-site model - never hardcode a site URL or path elsewhere.

## Pull requests and review

- **All changes go through a PR.** No direct pushes to `develop` or `main`.
- **Minimum 1 approving review** before merging to `develop`.
- **Minimum 1 approving review** before merging to `main`.
- **The PR author cannot self-approve** (enforced by GitHub — the author cannot
  approve their own PR).
- **Stale approvals are dismissed** automatically when new commits are pushed.

### Branch protection (`develop` and `main`)

Enforced in GitHub (see `docs/github-setup.md`):

- Require pull requests before merging (no direct pushes).
- Require status checks to pass (the smoke check gates merges).
- Require branches to be up to date before merging.
- Require 1 approving review; author cannot self-approve.
- Dismiss stale approvals when new commits are pushed.
- Disable force-pushes and branch deletion on protected branches.

## Before you push

The Husky pre-commit hook runs ESLint and the scenario linter and blocks PNG
baselines committed outside Docker. Run these locally first:

```bash
npm run lint && npm run lint:scenarios
```

Framework modifications follow the invariants in
`.github/agents/solventum-dev.agent.md`.
