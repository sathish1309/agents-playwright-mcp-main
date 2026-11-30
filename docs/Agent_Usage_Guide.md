# Solventum Copilot Agents — Usage Guide
## What Changed and What You Need to Do

**Last Updated:** September 9, 2026  
**Applies To:** All team members using GitHub Copilot in VS Code for Solventum-MarTech automation

---

## Before You Start Any Copilot Session — Model Selection

> **This is the most important step. Do it every time before using any agent.**

1. Open **Copilot Chat** in VS Code
2. Click the **model picker** at the top of the chat panel
3. Select **Claude Sonnet 5**
4. You are now ready to use any agent

**Do NOT use Auto.** The Auto setting routes requests to expensive premium models (Claude Opus 5, GPT-6 Astra) and causes high credit consumption. The team has a monthly limit of 5,000 credits (~$50). Claude Sonnet 5 gives the same quality output for Playwright BDD work at a fraction of the cost.

> ⚠️ The agents cannot detect or change the model for you — this step is always manual.

---

## One New Session Per Task

Start a **fresh Copilot Chat session** for each discrete task. Do not use one long session for an entire workday.

**Why:** Every message in a session carries the full conversation history as context. The longer a session runs, the more tokens each message costs. Short, focused sessions are significantly cheaper.

| Do This | Not This |
|---|---|
| New session for each scenario you write | One session from 9am to 5pm |
| New session for each PR review | One session covering 3 different PRs |
| New session for each framework change | One session mixing scenario writing and framework fixes |

---

## For Testers (`@solventum-tester`)

### What Changed
The tester agent no longer browses the live website every time you ask it to write a scenario. Instead, it uses a **local DOM snapshot cache** — a saved copy of each page's elements stored on your machine. This avoids fetching the same page repeatedly and significantly reduces credit usage.

### What This Means for You
Most of the time, **nothing changes in how you work**. You still describe what you want to test in plain English and the agent writes the scenario and feature file. The agent handles the cache silently in the background.

The only new things you need to know:

---

### Weekly Refresh — Every Monday Morning

At the start of each sprint week, before writing any new scenarios, open Copilot Chat, select `@solventum-tester`, and type:

```
refresh all snapshots
```

The agent will update the saved copies of all pages automatically and tell you how many were refreshed. This takes a few minutes and keeps the cache accurate for the whole week.

**Set a recurring Monday morning reminder for this.**

---

### On-Demand Refresh — When a Page Has Changed Mid-Week

If you notice a scenario is failing because a page has been redesigned, or if the team tells you a specific page has been updated, ask the agent:

```
refresh snapshot for <page-name>
```

Examples:
```
refresh snapshot for search-results
refresh snapshot for homepage
refresh snapshot for product-detail
```

The agent will fetch only that page fresh and update the saved copy. You do not need to refresh all pages — just the one that changed.

---

### If a Snapshot-Based Scenario Fails in CI

If a test fails in CI and the error suggests an element was not found, the cached snapshot may be out of date. Tell the agent:

```
refresh snapshot for <page-name>
```

Then ask it to regenerate the feature file. If the problem persists after a refresh, switch to `@solventum-dev` for framework-level investigation.

---

### Everything Else — No Change

- Describe your test in plain English → agent writes the scenario ✅
- Ask "does this page have X?" → agent checks the cache, browses live only if needed ✅
- Ask for a template → same as before ✅
- Run tests → same npm scripts as before ✅
- Hard rules remain the same — no raw URLs in scenarios, no editing framework files ✅

---

## For Reviewers (`@solventum-reviewer`)

### What Changed
The reviewer agent now has two review modes — **Full Review** for fresh PRs and **Delta Review** for re-pushed PRs. It determines the mode automatically by reading the PR history. You do not need to tell it which mode to use.

### What This Means for You
The way you invoke the agent is identical to before:

```
Review PR #<number>
```

What changes is what the agent does next.

---

### Fresh PR (First Push) — Full Review

If the PR has never been reviewed before, the agent runs the complete 18-point checklist with all 5 MCP tools. This is the same behaviour as before. Expect the same level of detail in the output.

---

### Re-Pushed PR (Changes After a Clean Review) — Delta Review

If the PR was already reviewed and all checks passed, and the author has pushed new commits, the agent runs a **Delta Review**:

- It reads only the new commits since the last review
- It runs `summarise_results_json` always (CI ran again, so results are always new)
- It runs the other 4 MCP tools **only if** the file types they check appear in the new changes
- Checks that are enforced by lint (and lint passed in CI) are automatically marked Pass — no re-run needed

The output will clearly show which checks ran, which were skipped (not triggered by the delta), and which were auto-passed by lint.

---

### Re-Pushed PR With a Prior Failure — Targeted Re-Run

If the previous review had any **Fail** items and the author has pushed fixes, the agent:

- Runs the Delta Review as above
- **Also re-runs every check that previously failed**, regardless of which files changed

The output will list these explicitly under `Re-running previously failed checks:` at the top.

---

### Reading the Output — What Skip Means

In a Delta Review, you will see **Skip** for some checklist items. This does NOT mean the check was ignored. It means:

- The file types that check covers were not touched in the new delta, so no new violation is possible
- The check passed in the prior Full Review and nothing relevant changed

**Skip in a Delta Review = Pass by elimination.** Only a **Fail** requires action.

---

### Everything Else — No Change

- Output format is the same: Invariant table → Suggested PR comment → Clarifying questions ✅
- The agent never writes files, never pushes, never approves ✅
- If it finds a Fail, the suggested PR comment is ready to paste into GitHub ✅

---

## For Developers (`@solventum-dev`)

### What Changed
No changes to the developer agent instructions. Your workflow is identical to before.

### What You Need to Know About the Snapshot Cache

The `.dom-snapshots/` folder exists in the framework root on each developer's local machine. It is listed in `.gitignore` and **must never be committed**. If you see it appear in `git status`, do not stage it.

If the tester reports that a snapshot-based scenario is generating wrong selectors after a page change you made, ask the tester to run:

```
refresh snapshot for <page-name>
```

This is not a framework change — no action needed from you unless the page structure change requires new step definitions.

---

## Summary — Quick Reference Card

| Role | Before Each Session | Weekly | When Something Breaks |
|---|---|---|---|
| **All roles** | Switch model to Claude Sonnet 5 | — | — |
| **All roles** | Start a new session per task | — | — |
| **Tester** | Nothing extra | Run `refresh all snapshots` every Monday | Run `refresh snapshot for <page>` |
| **Reviewer** | Nothing extra | — | Full Review auto-triggered on fresh PRs |
| **Developer** | Nothing extra | — | Never commit `.dom-snapshots/` |

---

## Why These Changes Were Made

The team hit high Copilot credit consumption due to:
- **Auto model** routing to expensive premium models on every request
- **Tester agent** fetching full live page DOM snapshots on every scenario (even for pages already seen)
- **Reviewer agent** running all 5 MCP tools and 18 checks on every PR push, including re-pushes with minor changes
- **Long sessions** accumulating context cost over a full workday

These changes are estimated to reduce credit consumption by **60–80%** while maintaining the same output quality.

For the full technical analysis, see `Copilot_Credit_Usage_Analysis.md` in this folder.
