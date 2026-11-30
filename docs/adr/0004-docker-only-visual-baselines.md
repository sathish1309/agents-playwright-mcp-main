# ADR 0004: Generate Visual Baselines Only Inside Docker

## Status

Accepted

## Context

Visual snapshots are sensitive to operating system, browser build, installed fonts, and
graphics stack differences. The repository includes `npm run visual:update-baselines`,
which delegates to `scripts/update-baselines.sh` and runs Playwright inside the official
Docker image. The MCP server also includes `check_baseline_origin` to inspect staged PNG
baseline changes before commit.

Allowing baselines from arbitrary local machines would make visual tests noisy and would
turn expected screenshots into host-specific artifacts instead of shared reference data.

## Decision

Visual baselines must only be regenerated through the Docker-backed
`npm run visual:update-baselines` path. PNG baseline changes from local host runs are not
valid for commit.

## Consequences

- Contributors must not stage or commit PNG baselines generated outside Docker.
- The pre-commit and review workflow should treat staged PNGs as requiring baseline
  origin verification.
- Local visual debugging may still be useful, but local host screenshots are diagnostic
  artifacts only, not authoritative baselines.
