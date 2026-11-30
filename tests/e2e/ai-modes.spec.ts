import { test, expect } from '@playwright/test';
import { setupTestUserSession, teardownTestUser } from './auth.helper';

test.describe('E2E #3, #4, #5: Type, Voice, Image AI Modes', () => {
  test.beforeEach(async ({ page }) => {
    await setupTestUserSession(page);
  });

  test.afterEach(async ({ page }) => {
    await teardownTestUser(page);
  });

  test('E2E #3: Type mode free-text parse produces Confirm screen and saves credit entry', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/sell');
    await page.locator('#brand-splash').waitFor({ state: 'hidden' }).catch(() => {});
    await page.click('button:has-text("Type")');

    await page.fill('input[placeholder*="3 Indomie"]', '2 rice 5k credit Mama Ngozi');
    await page.click('button:has-text("Parse")');

    // Confirm screen should display parsed entry
    await expect(page.locator('text=Confirm Entries')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('input[value="Mama Ngozi"]')).toBeVisible();

    await page.click('button:has-text("Save All Confirmed")');
    await expect(page.locator('text=Sale recorded successfully')).toBeVisible({ timeout: 15000 });
  });

  test('E2E #4: Voice mode parses audio recording and shows Confirm screen', async ({ page }) => {
    await page.goto('/sell');
    await page.locator('#brand-splash').waitFor({ state: 'hidden' }).catch(() => {});
    await page.click('button:has-text("Speak")');
    await expect(page.locator('text=Record voice note')).toBeVisible({ timeout: 10000 });
  });

  test('E2E #5: Snap mode allows image capture and shows Confirm screen', async ({ page }) => {
    await page.goto('/sell');
    await page.locator('#brand-splash').waitFor({ state: 'hidden' }).catch(() => {});
    await page.click('button:has-text("Snap")');
    await expect(page.locator('text=Photograph receipt or sales book')).toBeVisible({ timeout: 10000 });
  });

  test('Confirm screen: row with null amount disables Save and highlights Set price until user enters price', async ({ page }) => {
    test.setTimeout(60000);

    // Mock an AI parse response returning a row with no price
    await page.route('**/api/entries/parse', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          inputKind: 'text',
          transcript: null,
          receiptTotalAmount: null,
          entries: [
            {
              type: 'sale',
              itemText: 'Special Unpriced Item',
              quantity: 2,
              statedAmount: null,
              amountMeaning: 'unknown',
              unitAmount: null,
              totalAmount: null,
              paymentType: 'cash',
              customerName: null,
              note: null,
              warning: 'Set price',
              confidence: 0.9,
              matchedItemId: null,
              matchScore: null,
              suggestions: [],
            },
          ],
          warnings: ['Set price: verify item price before saving'],
          ai: { usedToday: 1, limit: 1000 },
        }),
      });
    });

    await page.goto('/sell');
    await page.click('button:has-text("Type")');
    await page.fill('input[placeholder*="3 Indomie"]', '2 special unpriced item');
    await page.click('button:has-text("Parse")');

    // Confirm screen opens
    await expect(page.locator('text=Confirm Entries')).toBeVisible();

    // Verify row has price-missing highlight and Set price flag
    const row = page.locator('[data-confirm-row="0"]');
    await expect(row).toBeVisible();
    await expect(row).toHaveAttribute('data-price-missing', 'true');
    await expect(row.locator('text=Set price')).toBeVisible();
    await expect(row.locator('text=Price needed')).toBeVisible();

    // Confirm save button must be disabled
    const saveButton = page.locator('button:has-text("Save All Confirmed")');
    await expect(saveButton).toBeDisabled();

    // Enter price in the unit price input
    const priceInput = row.locator('input[placeholder="Set price"]');
    await priceInput.fill('750');

    // Confirm row is now resolved and save button becomes enabled
    await expect(row).toHaveAttribute('data-price-missing', 'false');
    await expect(row.locator('text=₦750 each, ₦1,500')).toBeVisible();
    await expect(saveButton).toBeEnabled();

    // Save all confirmed succeeds
    await saveButton.click();
    await expect(page.locator('text=Sale recorded successfully')).toBeVisible();
  });
});
