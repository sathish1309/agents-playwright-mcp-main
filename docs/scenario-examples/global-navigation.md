## Scenario: Global navigation

This is a documentation example only. Do not place this file under `scenarios/`.

Use `.github/prompts/scenario-template.prompt.md` as the source template when drafting new scenarios.

**Tags:** @smoke
**Environment:** prod-public
**Preconditions:**
  - The homepage is open
  - The Medical division is available
**Actions:**
  1. I navigate to "/medical/"
  2. I click the "Search" button
**Expected Results:**
  - The page title should contain "Medical"
