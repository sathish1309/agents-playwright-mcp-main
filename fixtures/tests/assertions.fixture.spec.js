import { test, expect } from '@playwright/test';

/**
 * Regression test for I8. `Then('I should not see {string}', ...)` in
 * steps/common/assertions.steps.js is a BDD step registered via createBdd() - it has no
 * exported function to import directly, so this test exercises the exact assertion
 * expression the step uses, against a faked page (page.route(), no live site needed).
 * Same approach as fixtures/tests/consent.fixture.spec.js for the I7 fix.
 */
async function assertShouldNotSee(page, text) {
  // Mirrors the exact expression used in steps/common/assertions.steps.js.
  await expect(page.getByText(text, { exact: false }).first()).toBeHidden();
}

test.describe(
  'assertions.steps — "I should not see" reflects real visibility, not raw DOM presence (I8)',
  () => {
  // The assertion is inside the assertShouldNotSee() helper above, which
  // eslint-plugin-playwright can't see into.
  // eslint-disable-next-line playwright/expect-expect
  test('a forbidden string that is present in the DOM but CSS-hidden correctly passes', async ({
    page,
  }) => {
    await page.route('https://example.test/i8-hidden', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body:
          '<!doctype html><html><body><div style="display:none;">' +
          'Forbidden text</div></body></html>',
      })
    );
    await page.goto('https://example.test/i8-hidden');
    await assertShouldNotSee(page, 'Forbidden text');
  });

  test('a forbidden string that is actually visible correctly fails', async ({ page }) => {
    await page.route('https://example.test/i8-visible', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html><body><div>Forbidden text</div></body></html>',
      })
    );
    await page.goto('https://example.test/i8-visible');
    await expect(assertShouldNotSee(page, 'Forbidden text')).rejects.toThrow();
  });
  }
);
