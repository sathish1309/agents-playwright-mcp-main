---
description: One-time local setup for the DOM snapshot cache. Run this prompt in @solventum-dev to create the folder structure, update .gitignore, and verify the setup is correct. Every tester runs this once after pulling the updated agents from the repo.
tools:
  - editFiles
  - runCommands
  - codebase
allowedCommands:
  - node scripts/setup-snapshot-cache.js
  - git status
  - git diff
---

# Setup: DOM Snapshot Cache

You are setting up the DOM snapshot cache on this tester's local machine. Follow every step in order. Do not skip any step. Report the result of each step before moving to the next.

## What this sets up

A local `.dom-snapshots/` folder that the `@solventum-tester` agent uses to cache page snapshots for 7 days, avoiding repeated live browser navigation and reducing Copilot credit consumption by 70–80%.

---

## Step 1 — Run the setup script

Run the setup script that was committed to the repo:

```
node scripts/setup-snapshot-cache.js
```

This script:
- Creates the full `.dom-snapshots/` folder structure for all environments and sites
- Verifies `.gitignore` already contains the `.dom-snapshots/` entry (added when agents were committed)
- Prints a success summary listing every folder created

If the script exits with code 0, report: **"Step 1 complete — folder structure created."**
If it fails, show the error output and stop. Do not proceed to Step 2.

---

## Step 2 — Verify the folder structure

Run:

```
git status
```

Confirm that `.dom-snapshots/` does NOT appear in the git status output. It must be gitignored — if it appears, stop and report: **"ERROR: .dom-snapshots/ is not gitignored. Check .gitignore."**

If it does not appear in git status, report: **"Step 2 complete — .dom-snapshots/ is correctly gitignored."**

---

## Step 3 — Confirm agent files are present

Check that both updated agent files exist in `.github/agents/`:

- `.github/agents/solventum-tester.agent.md`
- `.github/agents/solventum-reviewer.agent.md`

Use the `codebase` tool to confirm both files exist. If either is missing, report: **"ERROR: <filename> not found in .github/agents/. Run `git pull` to get the latest agent files."**

If both exist, report: **"Step 3 complete — agent files are present."**

---

## Step 4 — Final summary

Report the following to the tester:

```
Setup complete. Your local DOM snapshot cache is ready.

Folder structure created at: .dom-snapshots/
  stage/solventum/
  stage/littmann/
  stage/adobe-learning/
  prod-public/solventum/
  prod-public/littmann/
  prod-public/adobe-learning/
  qa/solventum/
  qa/littmann/
  dev/solventum/
  dev/littmann/

What to do next:
1. Open Copilot Chat, select @solventum-tester
2. Type: refresh all snapshots
   This fetches a fresh snapshot for every page in the framework.
   Do this once now, then every Monday morning.

The cache is now active. The tester agent will use cached snapshots
instead of browsing live pages, saving Copilot credits automatically.
```
