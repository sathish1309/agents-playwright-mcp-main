# Runbook Authoring Guide

This is a living playbook of patterns and anti-patterns for writing and executing
`docs/superpowers/runbooks/*.md` files -- especially the **"client repository" runbooks**
(e.g. `2026-07-17-scenario-authoring-guardrails-client-runbook.md`,
`2026-07-17-gherkin-generation-quality-client-runbook.md`) that get handed to GitHub
Copilot in a separate, independently-deployed copy of this framework.

**Why this file exists:** the first real-world execution of a client runbook surfaced
five distinct conflicts when the working branch was rebased/merged against a moving PR
target branch. None of them were caused by a bad runbook -- they were caused by a gap in
the *template* every runbook follows: nothing told Copilot to re-sync before landing, only
before starting. This file exists so that gap (and future ones like it) gets closed once,
centrally, instead of once per runbook.

**How this file grows:** every runbook execution that hits a STOP-and-report situation,
an unexpected conflict, or a workaround not covered below should feed a **Runbook
Execution Report** (see the pattern near the end of this file) back into a PR against
this file, so the next runbook benefits.

---

## Pattern: reserved sentinel values for "must never validate" probes

A test that proves a lint/whitelist rule rejects an *unknown* value must probe with a
value that can **never legitimately become valid later**. Do not use a plausible
real-world name (a prior version of this repo's own tests used `@ui` as the "unknown tag"
probe -- a name plausible enough that it became a real, whitelisted tag, silently breaking
those tests).

**Convention:** use `@bogus-tag` for any Gherkin-tag "unknown value" probe, anywhere in
this repo or a client repo. Do not invent a new one per rule. If a non-tag sentinel is
needed (e.g. an unknown site key, an unknown environment), follow the same shape:
`bogus-<noun>` -- obviously fake, never a plausible future real value.

## Pattern: append, don't replace, for shared files

Any runbook task that creates a registry, whitelist, or test file must handle the case
where that file **already exists** on the repository it's being applied to (created
independently by other, concurrent work):

- Check whether the file exists first.
- If it exists, **append** at a named anchor (e.g. "add this immediately after the last
  `test.describe` block") -- never assume a full-file "Find" block will still match.
- Only use a literal "Create this file with this exact content" instruction when the
  file is genuinely expected to be new in every target repository.

This alone does not eliminate every conflict (two independent branches that each
*created* the same new file will still conflict at merge/rebase time, even if both used
"append" semantics on their own side) -- see the next pattern for why a runbook cannot
rely on this alone.

## Pattern: narrow, unique Find/Replace anchors

When a "Find this / Replace with" block spans an entire multi-line region (e.g. a whole
import block), a concurrent, unrelated addition to that same region (another import line
inserted by someone else) breaks the anchor even though the actual change you're making
doesn't conflict semantically. Prefer anchoring on the single line/token immediately
before or after your insertion point, not a multi-line snapshot of the whole region.

## Pattern: retroactive-enforcement reconciliation

Whenever a runbook task **adds a new rule** (a lint rule, a whitelist), that rule can
retroactively fail code that was written concurrently, before the rule existed -- this is
not a bug in the concurrent code, it's an ordering problem. Every such task must include:

1. A re-scan step, run again immediately before opening the PR (see the mandatory final
   task below), not just once against the state that existed when the task was written.
2. A **documented, per-rule-type resolution** -- never silently disable or weaken the new
   rule to make a rebase pass:
   - **New tag(s) not in the whitelist:** add them to `fixtures/test-data/tags.js` with a
     comment citing where they came from (e.g. "introduced in base branch scenario
     X -- see PR #NNNN"). Do not add the *enforcement* for anything beyond "is this tag
     spelled/known" (e.g. don't also make it auth-required) unless that was independently
     confirmed.
   - **New code that violates `local/no-manual-url-assertion`:** rewrite using
     `expect(page).toHaveURL(...)` -- see `steps/common/assertions.steps.js` for the
     existing pattern. Preserve the same behavioral coverage (hostname check, query-param
     check) rather than just making the lint error go away.
   - **New code that violates any other newly-added rule:** fix the code using that
     rule's own documented replacement pattern (see the rule's `messages` in
     `scripts/lint/*.js`) -- do not add an inline `eslint-disable` to route around it.

## Pattern: STOP-vs-auto-resolve boundary

Copilot may resolve these **mechanically**, without asking:
- Import-line unions (two branches added different, non-overlapping imports to the same
  block) -- keep both, de-duplicate.
- Test-file append conflicts where both sides' content is clearly additive
  (`test.describe` blocks with different names/probes) -- keep both blocks.
- Whitelist extensions for tags/values that are unambiguously real (used in a committed
  scenario/feature on the incoming side) -- add them per the pattern above.

Copilot must **STOP and report** rather than guess when:
- A "Find" block doesn't match at all (not just "has extra lines nearby" -- genuinely
  different content).
- Resolving a conflict would change test *semantics* (not just formatting/ordering).
- A newly-introduced rule's violation doesn't have an obvious, behavior-preserving fix
  (e.g. the concurrent code's intent is unclear).
- Anything this guide doesn't yet cover -- report the specific situation back instead of
  inventing a new pattern silently. That report is exactly what should turn into a PR
  against this file afterward.

## Mandatory first check: base branch when a dependency runbook hasn't merged yet

Several runbooks declare a `Depends on:` upstream item (e.g. MARTECH-1428 depends on
MARTECH-1431; NEW-06 depends on NEW-05) and every runbook's `Base:` line names the shared
PR target branch (e.g. `feature/MARTECH-DEMO-SPRINT3`) as if it were always safe to
branch from directly. That assumption only holds once the dependency's own PR has
**merged** into that target branch. If it hasn't yet, branching from the target branch
directly produces a broken result: content this runbook links to or builds on
(`docs/coding-standards.md`, `docs/governance.md`'s stub, a maintainer handle, a
template file) simply won't exist yet on the new branch.

**Before running Task 0 of any runbook with a `Depends on:` line**, check whether the
upstream dependency's PR has already merged into the declared PR target branch:
```bash
git fetch origin
git merge-base --is-ancestor <upstream-working-branch> origin/<pr-target-branch>
echo $?   # 0 = already merged, 1 = not merged yet
```
- **If already merged (`0`):** proceed exactly as the runbook's `Base:`/Task 0 says --
  branch from the PR target branch directly.
- **If not yet merged (`1`):** branch from the upstream dependency's own working branch
  instead of the PR target branch, but still **target the same PR target branch** when
  opening this runbook's PR:
  ```bash
  git checkout <upstream-working-branch>
  git pull
  git checkout -b <this-runbook's-working-branch>
  ```
  Note this substitution explicitly in the Runbook Execution Report (which base was
  actually used, and why).
- **After the upstream dependency's PR merges**, rebase this runbook's branch onto the
  now-updated PR target branch before opening (or before requesting review on) this
  runbook's own PR:
  ```bash
  git fetch origin
  git rebase origin/<pr-target-branch>
  ```
  If the upstream PR was **squash-merged**, this rebase will show the upstream commits
  as conflicting/duplicate against the squashed commit -- that is expected. Resolve by
  dropping this branch's now-duplicate upstream commits (`git rebase --skip` per
  commit, or an interactive rebase dropping them), keeping only this runbook's own new
  commits on top of the target branch's tip. Re-run Final Verification afterward per
  the same discipline as the "Mandatory final task" section below.

## Mandatory final task: rebase onto the PR target branch and reconcile

Every runbook whose tasks add a lint rule, a whitelist, or a shared registry/test file
must end (after its last content task, before "Final Verification") with a task shaped
like this:

```markdown
## Task N: Reconcile With the PR Target Branch Before Opening the PR

- [ ] Fetch and rebase (or merge, if your repository's convention prefers merge commits
  for this branch) your working branch onto the current tip of the PR target branch:
  ```bash
  git fetch origin
  git rebase origin/<pr-target-branch>
  ```
- [ ] For any textual conflict, resolve using the "STOP-vs-auto-resolve boundary" and
  per-artifact patterns in `docs/RUNBOOK_AUTHORING_GUIDE.md` -- do not guess beyond them.
- [ ] After the rebase completes cleanly, re-run this runbook's full verification suite
  (not just the task that seemed related) -- new commits on the target branch may have
  introduced violations of a rule this runbook added, even with no textual conflict at
  all. If a new violation surfaces, apply the matching resolution pattern above and
  commit it as its own, clearly-labeled commit (e.g.
  `fix: reconcile tag whitelist with scenarios introduced on <target-branch>`).
- [ ] If a project has (or is worth adding) a repeatable "guardrail drift" check --
  re-running the specific lint/whitelist scan and printing a short structured report of
  new violations, in the style of `scripts/check-scenario-reuse.js` -- prefer running that
  over freeform reasoning across a raw multi-file diff. It is cheaper (smaller context,
  less back-and-forth) and less dependent on the underlying model's reasoning strength,
  since the task becomes "run script, read short report, apply the matching template fix"
  instead of "negotiate a conflict from scratch."
```

## Pattern: PR creation is manual

Runbooks must **push the branch and stop** -- they must never call `gh pr create`,
`az repos pr create`, or otherwise automate PR creation. End the runbook with:

```markdown
## Push the Branch and Prepare the PR

```bash
git push -u origin <working-branch>
```

Do not open the PR yourself. Output the following for the user to paste into a manually
created PR:

**Title:** ...
**Summary:** ...
```

Keep generating the Title/Summary content (covering what/why/changes/validation,
baseline vs. final numbers) -- only the automated creation step is removed.

## Pattern: git-status completeness check before every commit

Every runbook task already declares its own exact `Files:` list. Before every commit
step in the runbook (not just at the end), Copilot must:

```bash
git status --porcelain
```

and reconcile the output against that task's declared `Files:` list:

- **An expected file is missing** from the status output -> the edit was not actually
  applied (a proposed change in the editor was never accepted/"kept") -- re-apply it
  before committing. This is the objective, tool-agnostic ground truth for whether an
  edit landed, regardless of what any particular editor's accept/reject UI shows.
- **An unexpected file is present:**
  - If it matches the probe-artifact convention below and should already be gitignored,
    it likely means the target repository hasn't picked up that `.gitignore` entry yet --
    delete it before committing.
  - If it's a plausible, legitimate output of this task that the `Files:` list simply
    omitted, flag it to the user rather than silently adding or discarding it.
  - If it's an unrecognized one-off artifact, ask the user whether to delete it or add it
    to `.gitignore` -- do not decide unilaterally.

## Pattern: probe/temp-artifact hygiene

This repo's own verification steps create throwaway probe files/directories (e.g.
`steps/__lint_probe__/`, `scenarios/__lint_probe_dir__/`, `scenarios/__reuse_probe_dir__/`)
that must be deleted immediately after the verification step that created them. As
defense-in-depth against a missed cleanup step, `.gitignore` also excludes the whole
naming convention (`__..probe..__`) repo-wide -- see the entry there. Any **new** throwaway
artifact a runbook introduces should follow that same double-underscore-wrapped `probe`
naming convention so it's covered automatically, or be added to `.gitignore` explicitly if
it's expected to recur.

## Pattern: cost/token discipline

Default to **Auto** model selection for the whole runbook-execution session -- most tasks
are mechanical, low-judgment (create a branch, write a file, run a lint command, read its
output) and do not need a premium/high-reasoning model. Only consider manually escalating
the model for the specific "Reconcile With the PR Target Branch" task above, and only if
a guardrail-drift script's report (or the raw conflict) doesn't map cleanly onto a
documented pattern in this guide. Blanket-pinning a premium model for an entire session
pays that model's cost multiplier on every trivial turn, not just the few that need it.

Other cheap habits: batch file reads instead of re-reading the same file across turns;
run the narrowest correct verification command per task (already this repo's convention)
instead of the full suite after every step; prefer a deterministic script's structured
output over asking the assistant to "explore" when the answer is grep-able.

## Mandatory final task: Runbook Execution Report

The very last task in every client runbook, after "Final Verification" and after pushing
the branch, is to output a structured summary -- **not** committed as part of the PR (it's
process metadata for the reference repository, not part of the client repository's
change) -- covering:

- Every task where the runbook's literal text needed adaptation (a "Find" block that
  didn't match cleanly, a STOP-and-report event) and what was actually done.
- Every conflict hit during the "Reconcile" task and its resolution.
- Any whitelist/registry entries added and why.
- Any stray/unexpected files found during the git-status completeness check and how each
  was resolved (deleted, gitignored, flagged).
- Baseline vs. final verification numbers.
- Anything encountered that this guide doesn't yet cover.

Bring this report back to `solventum-playwright-mcp` as the basis for a PR against
this guide -- that is how the next runbook gets better than this one.
