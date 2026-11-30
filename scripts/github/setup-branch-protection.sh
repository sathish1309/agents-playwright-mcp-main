#!/usr/bin/env bash
#
# Apply MARTECH branch-protection standards to develop and main.
# Run in the client GitHub environment with `gh` authenticated (repo admin).
#
#   ./scripts/github/setup-branch-protection.sh
#   OWNER_REPO="your-org/solventum-playwright-mcp" ./scripts/github/setup-branch-protection.sh
#   STATUS_CHECKS="Smoke Tests;Lint" ./scripts/github/setup-branch-protection.sh
#
# Policy applied to each branch:
#   - Require a pull request before merging (blocks direct pushes)
#   - Require status checks to pass, and branch to be up to date (strict)
#   - Require 1 approving review; dismiss stale approvals on new commits
#   - Author self-approval is blocked by GitHub inherently
#   - Disable force-pushes and branch deletion
#
# Idempotent: re-running overwrites the protection with the same settings.

set -euo pipefail

BRANCHES=("develop" "main")

# Resolve owner/repo: env override, else current repo via gh.
if [[ -z "${OWNER_REPO:-}" ]]; then
  OWNER_REPO="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"
fi
echo "Target repository: ${OWNER_REPO}"

# Required status-check contexts (job/check names that must pass before merge).
# Semicolon-separated so names may contain spaces. Default: the smoke job.
STATUS_CHECKS="${STATUS_CHECKS:-Smoke Tests}"

# Set to true only once a real CODEOWNERS team exists in the org.
REQUIRE_CODEOWNERS="${REQUIRE_CODEOWNERS:-false}"

# Build a JSON array of contexts from the semicolon-separated list.
contexts_json=""
IFS=';' read -ra _checks <<< "${STATUS_CHECKS}"
for c in "${_checks[@]}"; do
  c="${c#"${c%%[![:space:]]*}"}"   # trim leading whitespace
  c="${c%"${c##*[![:space:]]}"}"   # trim trailing whitespace
  [[ -z "${c}" ]] && continue
  contexts_json+="\"${c}\","
done
contexts_json="[${contexts_json%,}]"

for BRANCH in "${BRANCHES[@]}"; do
  echo "Applying branch protection to '${BRANCH}' (status checks: ${STATUS_CHECKS})..."
  gh api \
    --method PUT \
    -H "Accept: application/vnd.github+json" \
    "/repos/${OWNER_REPO}/branches/${BRANCH}/protection" \
    --input - <<JSON
{
  "required_status_checks": {
    "strict": true,
    "contexts": ${contexts_json}
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "required_approving_review_count": 1,
    "dismiss_stale_reviews": true,
    "require_code_owner_reviews": ${REQUIRE_CODEOWNERS}
  },
  "restrictions": null,
  "required_linear_history": false,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_conversation_resolution": true
}
JSON
  echo "  done: ${BRANCH}"
done

echo "Branch protection applied to: ${BRANCHES[*]}"
echo "Note: the smoke check must run at least once before it can pass a merge gate."
