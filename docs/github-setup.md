# GitHub setup runbook (client environment)

These steps configure the standards from `CONTRIBUTING.md` that live **outside the
repo** — branch protection and review rules. They must be run **in the client
GitHub environment**, where the repository and `gh` CLI can reach the hosted
GitHub instance. They cannot be applied from the authoring/offline environment.

Run order: push the repo → set the default branch → apply branch protection →
configure the default target environment (stage) → (optionally) switch the runner.

## 1. Push and set the default branch

```bash
# From the repo root, with the client GitHub remote configured:
git push origin develop main

# Make develop the default branch (integration branch):
gh repo edit --default-branch develop
```

## 2. Apply branch protection

Requires `gh` authenticated against the client GitHub instance with admin on the
repo. The helper script applies the same policy to `develop` and `main`:

- PR required before merging (blocks direct pushes)
- Required status checks must pass, and branch must be up to date (strict)
- Minimum 1 approving review
- Author cannot self-approve (inherent to GitHub)
- Stale approvals dismissed on new commits
- Force-pushes and branch deletion disabled

```bash
./scripts/github/setup-branch-protection.sh
```

The script auto-detects the repo via `gh repo view`. To target a specific repo or
change the required checks (semicolon-separated, names may contain spaces):

```bash
OWNER_REPO="your-org/solventum-playwright-mcp" ./scripts/github/setup-branch-protection.sh
STATUS_CHECKS="Smoke Tests" ./scripts/github/setup-branch-protection.sh
```

> The default required check is **`Smoke Tests`** (the smoke workflow's job name).
> A required context must run at least once before it can gate a merge, so run the
> smoke workflow once after the first push.

### Manual equivalent (GitHub UI)

If you prefer the UI: **Settings → Branches → Add branch ruleset** (or classic
**Branch protection rule**) for `develop` and again for `main`:

- ☑ Require a pull request before merging
- ☑ Require approvals → **1**
- ☑ Dismiss stale pull request approvals when new commits are pushed
- ☑ Require status checks to pass before merging → add **Smoke Tests**
- ☑ Require branches to be up to date before merging
- ☑ (optional) Require review from Code Owners — needs a valid `.github/CODEOWNERS`
- ☑ Do not allow bypassing the above settings
- ☐ Allow force pushes → **off**   ·   ☐ Allow deletions → **off**

> Note: GitHub does not allow a PR author to approve their own PR, so
> "author cannot self-approve" needs no extra setting.

## 3. Configure the default target environment (stage)

The target is a **pipeline configuration, not tied to the branch**, and is controlled by
two independent variables: `TEST_ENV` selects the tier (the default is **QA**; the
automation can also be pointed at **dev**, **stage**, or **prod**), and `SITE` selects
the brand/site to run against (defaulting to `solventum` for full backward compatibility
with existing single-site CI setups that don't set `SITE` at all). The workflows
currently read `vars.BASE_URL` / `vars.TEST_ENV` only - wiring `SITE` into the CI
workflow matrix is a separate, not-yet-made decision. Setting `vars.SITE` today has
no effect on hosted CI runs; it only affects local `npm run test:*` invocations via
`scripts/run-multi-site-suite.js`. Set the repo-level defaults for `BASE_URL` /
`TEST_ENV` (and optionally `SITE`, for forward compatibility once CI wiring lands):

```bash
gh variable set BASE_URL --body "https://qa.<your-domain>"   # QA base URL
gh variable set TEST_ENV --body "qa"
gh variable set SITE --body "solventum"   # no-op for CI today; used by local scripts
```

To run against a different environment, override these variables (or store
per-environment configs as GitHub Environment variables and pick the environment
when dispatching a run). If you point runs at **prod**, gate that environment
behind required reviewers so production runs are deliberate:

- **Settings → Environments → prod → Required reviewers** (add the MARTECH QE team).

> Environment selection is configuration-driven, not branch-driven — on a merge the
> smoke run uses whatever target the pipeline is configured for (default stage).

## 4. CODEOWNERS

Edit `.github/CODEOWNERS` and replace `@your-org/martech-qe` with the real team
handle in the client org. Only enable "Require review from Code Owners" after the
team exists, or PRs will be un-mergeable.

## 5. Self-hosted runner (arc-martech-dev)

All four workflows already declare `runs-on: arc-martech-dev`:

- `.github/workflows/smoke.yml`
- `.github/workflows/visual.yml`
- `.github/workflows/regression.yml`
- `.github/workflows/pages.yml`

Confirm the ARC runner set supports the Docker `container:` image the workflows
use (`mcr.microsoft.com/playwright:...`) before relying on it in CI.

If the runner cannot host containers, fall back to `ubuntu-latest` (or another
GitHub-hosted runner) for the container jobs in the files above and revisit once
container support is confirmed.

## 6. Confirm the required status check is live

The branch protection in step 2 already marks **Smoke Tests** as a required check.
Trigger the smoke workflow once (push to `develop` or open a PR) so the check
appears and the merge gate becomes active. If you renamed the smoke job, re-run
the script with a matching `STATUS_CHECKS` value.

## 7. Reporting pipeline: GitHub Pages, email, and Teams notifications

The reporting pipeline (GitHub Pages dashboard, HTML email, Teams notifications)
needs secrets, a repo variable, and one manual UI step, none of which can be
completed from the authoring/offline environment - it requires access to the
client GitHub repo settings and (for step 7c) a Teams channel with permission
to add a Workflow.

### 7a. Required secrets and variable

> `TEAMS_WEBHOOK_URL` depends on 7c - do 7c first to obtain the webhook URL,
> or skip that one line for now and come back to it once 7c is done.

```bash
gh secret set SMTP_HOST --body "mailserv.3mhealth.com"
gh secret set SMTP_PORT --body "25"
gh secret set REPORT_EMAIL_FROM --body "No-reply-MarTech-QA@solventum.com"
gh secret set REPORT_EMAIL_TO --body "uchoudhary.cw@solventum.com"
gh secret set TEAMS_WEBHOOK_URL --body "<url from step 7c>"

gh variable set PAGES_URL --body "https://<org>.github.io/<repo>"
```

> The internal relay (`mailserv.3mhealth.com:25`) is an unauthenticated relay —
> do **not** set `SMTP_USER`/`SMTP_PASS`. It is typically only reachable from
> the corporate network/VPN or self-hosted CI runners, not GitHub-hosted
> runners on the public internet; confirm reachability from your runner
> before relying on it.

> If the relay presents a self-signed/internal CA certificate, Node will
> reject it with `self-signed certificate in certificate chain`. Fix by
> setting a `SMTP_CA_CERT` secret to the PEM contents of the relay's CA chain
> (same pattern as `TEAMS_CA_CERT` below) — do not disable TLS verification:
> ```bash
> gh secret set SMTP_CA_CERT --body-file path/to/relay-ca-chain.pem
> ```

> `send-report-email.js` exits silently (exit 0) if `SMTP_HOST` is unset, so
> email is opt-in - skipping these secrets does not break the workflows, it
> just skips the email step.

> Real secret values passed via `--body "<value>"` land in shell history and
> process listings on multi-user systems. If that's a concern, use
> `gh secret set NAME --body-file -` (reads from stdin) or `--body-file
> path/to/file` instead of a literal `--body` argument.

### 7b. Enable GitHub Pages (after the first successful publish run)

`peaceiris/actions-gh-pages` creates the `gh-pages` branch on its **first
successful run** - the branch does not exist yet as of this writing. Pages
cannot be enabled until after that first run succeeds, which itself requires
`actions: read` in `pages.yml`'s permissions so
`dawidd6/action-download-artifact` can read the artifact from the triggering
`Regression Tests` / `Smoke Tests` / `Visual Regression Tests` run.

> **GHES note:** this repo is hosted on GitHub Enterprise Server
> (`github.3mhealth.com`), which does not support `actions/upload-artifact@v4`
> / `download-artifact@v4` or the underlying `@actions/artifact` v2 API yet
> ("GHESNotSupportedError"). `smoke.yml`, `regression.yml`, and `visual.yml`
> all use `actions/upload-artifact@v3` for this reason - do not bump these to
> v4 until the GHES instance is upgraded to a version that supports the
> Actions Results API. `dawidd6/action-download-artifact@v3.1.4` in
> `pages.yml` already works with v3-uploaded artifacts on GHES, so it needs
> no change.

1. Push to `develop`/`main`, or wait for the nightly regression/visual
   schedule, so `pages.yml` runs and completes successfully at least once.
   (A `Smoke Tests` run from a PR is not sufficient - the Pages job explicitly
   skips `pull_request`-triggered runs.)
2. **Settings -> Pages -> Build and deployment -> Source** -> **Deploy from a
   branch**.
3. **Branch** -> `gh-pages` / `(root)` -> **Save**.
4. The dashboard is published at the URL you set in `PAGES_URL` above
   (`https://<org>.github.io/<repo>`).

### 7c. Teams webhook: migrate to the Workflows app (classic Connectors are retired)

Classic Teams "Incoming Webhook" Connectors - the mechanism the current
`TEAMS_WEBHOOK_URL` secret was created with - were retired by Microsoft in a
rollout that completed **May 22, 2026**; any webhook URL created the old way
has already stopped working. The replacement is the Teams **Workflows** app,
and it supports the same `MessageCard` JSON payload the `regression.yml` /
`visual.yml` / `smoke.yml` Teams-notify steps already send, so the title,
facts, and theme color will keep rendering - rotating the secret is enough
to restore notifications, no code changes required for that part.

> **Known limitation:** per Microsoft's Feb 2026 update to their Office 365
> Connectors retirement post, Workflows-app webhooks render `MessageCard`
> content but do **not** support `HttpPost`/`OpenUri` action buttons on
> MessageCard payloads. All three workflows' Teams payloads include a
> `potentialAction` "View Run" button (`regression.yml`, `visual.yml`,
> `smoke.yml`), and that button will silently stop appearing after the
> migration - nothing errors, the button just disappears. This is an
> accepted tradeoff for now: the run URL is still visible in the email
> report and the GitHub Pages dashboard, so the information isn't lost,
> just not clickable from Teams. If a clickable link in Teams matters to
> the QA team, a follow-up would need to either move the URL into a
> plain-text `facts` entry or migrate the payload format to Adaptive Cards
> in `regression.yml` / `visual.yml` / `smoke.yml` - out of scope for this
> doc-only task.

This step requires Teams admin/channel-owner access the authoring environment
does not have. Whoever has that access should:

1. In the target Teams channel, click **... (More options)** -> **Workflows**.
2. Search for and select the template **"Post to a channel when a webhook
   request is received."**
3. Follow the prompts to pick the destination team/channel and create the
   flow. Copy the generated webhook URL.
4. Update the secret:
   ```bash
   gh secret set TEAMS_WEBHOOK_URL --body "<new workflows webhook url>"
   ```
5. Verify with a real test POST before relying on it in CI:
   ```bash
   curl -s -H "Content-Type: application/json" -d '{
     "@type": "MessageCard",
     "@context": "https://schema.org/extensions",
     "themeColor": "00AA00",
     "summary": "Webhook migration test",
     "sections": [{ "activityTitle": "Teams Workflows webhook test - OK" }]
   }' "<new workflows webhook url>"
   ```
    In Windows PowerShell, `curl` is an alias for `Invoke-WebRequest`, so the
    Bash flags above (`-s`, `-d`) do not behave the same way. Use either
    `Invoke-RestMethod` or `curl.exe` explicitly:
    ```powershell
    $url = "<new workflows webhook url>"
    $body = @'
    {
       "@type": "MessageCard",
       "@context": "https://schema.org/extensions",
       "themeColor": "00AA00",
       "summary": "Webhook migration test",
       "sections": [{ "activityTitle": "Teams Workflows webhook test - OK" }]
    }
    '@

    Invoke-RestMethod -Method Post -Uri $url -ContentType "application/json" -Body $body
    ```
   Confirm the message appears in the channel before considering this step
   done. If it doesn't render, re-check the flow's trigger configuration in
   Power Automate (Teams -> Workflows -> your flow -> Edit).
