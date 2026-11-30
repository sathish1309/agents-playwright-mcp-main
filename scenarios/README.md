# Scenarios Directory

This directory is the live scenario inventory used by tooling and validation.

- Files in `scenarios/` are treated as active, executable scenario sources.
- Documentation-only examples must live under `docs/`, not under `scenarios/`.
- Every scenario file must begin with a `# <Feature Title>` heading (sentence case)
  before its first `## Scenario:` block. This heading becomes the `Feature:` line in
  the generated `.feature` file. Run `npm run lint:scenarios` — it will flag any file
  missing the heading.

For a documentation example, see `docs/scenario-examples/global-navigation.md`.
