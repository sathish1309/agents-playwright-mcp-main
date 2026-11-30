# Framework Governance

> **Status:** Stub. The full governance policy (scenario lifecycle, framework change
> process, PR requirements, escalation path) and the dependency-management policy are
> scoped separately and are intentionally not duplicated here.

## Framework maintainer

The designated framework maintainer for this repository is **Uday Choudhary**
(`@HKS0BLU`), with **Mat Gookin** (`@H5YAVTW`) as the alternate/backup approver for
framework-level changes.

Framework-level changes are those touching `playwright.config.js`, `fixtures/`,
`.github/workflows/`, `package.json`, and `scripts/mcp/`. Those paths are owned in
[.github/CODEOWNERS](../.github/CODEOWNERS) by the maintainer and alternate only, so
GitHub auto-requests their review on any PR that changes them.

## Code owners for everything else

All other paths are owned by the full QE team, any of whom can satisfy a code-owner
review:

| Name | Handle | Role |
|---|---|---|
| Uday Choudhary | `@HKS0BLU` | Framework maintainer |
| Mat Gookin | `@H5YAVTW` | Alternate/backup approver |
| Haritha J M | `@HXGAEW2` | QE team |
| Harish Sengottuvel | `@H58STGC` | QE team |

Handles above are usernames on this repository's GitHub Enterprise instance
(`github.3mhealth.com`, org `MMMPrivate`). They are deliberately individual handles
rather than a team handle; if a MARTECH QE team is created in the org, replace both the
CODEOWNERS entries and this section with that single team handle.

## What's next

- Full governance policy (scenario lifecycle, framework change process, PR requirements,
  escalation path).
- Dependency-management policy.
- Enabling "Require review from Code Owners" on the protected branches — see
  [docs/github-setup.md](github-setup.md).
