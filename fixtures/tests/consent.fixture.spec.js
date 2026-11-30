import { test, expect } from '../consent.fixture.js';

const FAKE_URL = 'https://example.test/i7-consent-race';

test.describe('consent.fixture - Securiti.ai auto-dismiss (I7 regression)', () => {
  test(
    'the banner is fully dismissed before the very next action runs, even though ' +
      'dismissal itself takes time',
    async ({ page }) => {
      await page.route(FAKE_URL, (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html>
<html><body>
  <button id="search" style="position:absolute;top:0;left:0;">Search</button>
  <button aria-label="Accept Cookies" style="position:absolute;bottom:0;right:0;"
    onclick="setTimeout(() => this.remove(), 150)">Accept All</button>
</body></html>`,
        })
      );

      await page.goto(FAKE_URL);
      // No manual wait for the banner here — this is exactly the race I7
      // describes. The banner takes 150ms to actually disappear after being
      // clicked (simulated Securiti.ai dismissal latency); the two buttons are
      // positioned so they never visually overlap, so Playwright's native
      // click-retries-on-obstruction cannot mask the race by accident.
      await page.getByRole('button', { name: 'Search' }).click();

      // A plain, non-retrying DOM count — NOT expect(locator).toHaveCount(0),
      // which auto-polls and would mask the race by waiting until it eventually
      // passes.
      // eslint-disable-next-line playwright/prefer-to-have-count -- deliberately non-retrying
      expect(await page.locator('[aria-label="Accept Cookies"]').count()).toBe(0);
    }
  );
});
