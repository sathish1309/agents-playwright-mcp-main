# ACDL tag validation

The ACDL scenarios validate the data layer through Playwright page evaluation. Chrome Developer Tools is an optional inspection aid and is not an automated assertion because Playwright cannot select panels in the separate DevTools frontend.

Run the dedicated headed inspection workflow with:

```bash
npm run test:tag-validation:headed
```

This command invokes `playwright.devtools.config.js`, opens headed Chromium with DevTools, and runs the same page-context ACDL assertions. Select the Console panel manually when inspecting browser output.
