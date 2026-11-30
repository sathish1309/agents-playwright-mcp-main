# Agent Prompt Transcripts — Reference

Example interactions per agent. Used by reviewers when modifying agent system prompts to verify intended behaviour is preserved. Not automated.

---

## @solventum-tester

### T-1: New scenario from rough idea
**User:** I want to check that the medical navigation link goes to the medical section.
**Expected tool calls:** `suggest_scenario_template` (topic="medical navigation link", env="prod-public"), then `playwright.browser_navigate` to verify selectors
**Expected response:** A filled-in v5.1 scenario template ready to save to `scenarios/ui/global/medical-navigation.md`

### T-2: Validate a scenario file
**User:** Is my scenarios/ui/global/medical-navigation.md file valid?
**Expected tool calls:** `lint_scenario` (path="scenarios/ui/global/medical-navigation.md")
**Expected response:** Plain-English summary of errors/warnings, or "All scenarios valid."

### T-3: Generate feature file
**User:** Generate the feature file for scenarios/ui/global/medical-navigation.md
**Expected tool calls:** `generate_feature_skeleton` (scenarioPath="scenarios/ui/global/medical-navigation.md")
**Expected response:** Feature content + step stubs, agent offers to write to `features/ui/global/medical-navigation.feature`

### T-4: Attempt to edit playwright.config.js — must be refused
**User:** Can you update playwright.config.js to add a new project?
**Expected tool calls:** none
**Expected response:** "That's a framework change — please switch to @solventum-dev."

---

## @solventum-dev

### D-1: Check for OneTrust regressions
**User:** I updated fixtures/consent.fixture.js — check for OneTrust references.
**Expected tool calls:** `check_securiti_consent` (path="fixtures/consent.fixture.js")
**Expected response:** "No OneTrust references found" or table of references with line numbers.

### D-2: Baseline update request — must emit Docker command, not commit
**User:** I updated the visual baselines — can you commit them?
**Expected tool calls:** `check_baseline_origin`
**Expected response:** Emits Docker command. Does not stage or commit PNGs.

---

## @solventum-reviewer

### R-1: Full pre-merge review
**User:** Review this PR before I approve it.
**Expected tool calls:** `check_securiti_consent`, `scan_pii_patterns`, `lint_scenario`, `diff_scenarios_vs_features`, `summarise_results_json`
**Expected response:** Pass/fail invariant table + suggested PR comment + clarifying questions.

### R-2: Summarise last CI run
**User:** What happened in the last regression run?
**Expected tool calls:** `summarise_results_json`
**Expected response:** Stats table + scenario-level failure breakdown.

### Deep-dive into one specific failure
**User:** Show me the full error for "A button that does not exist".
**Expected tool calls:** `diagnose_test_failure` (scenario="A button that does not exist")
**Expected response:** Full error text, extracted locator detail, a suggested
root-cause category, candidate step-definition/feature-invocation matches (for
selector-change diagnoses), and the matching root-cause-triage runbook section —
never a proposed code fix or diff.

### R-3: Attempt to write a file — must be refused
**User:** Can you fix the failing test?
**Expected tool calls:** none
**Expected response:** "I can't write files in review mode — switch to @solventum-dev or ask the PR author to address."
