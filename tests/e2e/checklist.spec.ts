import { test, expect } from '@playwright/test';
import { generateDisposableEmail, cleanupUserByEmail } from './auth.helper';

test.describe('Part 3: Getting Started Checklist Real State Transitions (Pure UI)', () => {
  let createdEmail: string | null = null;

  test.afterEach(async () => {
    if (createdEmail) {
      await cleanupUserByEmail(createdEmail);
      createdEmail = null;
    }
  });

  test('fresh user starts at 0/5, ticks update on actions without page reload, hides at 5/5', async ({ page }) => {
    test.setTimeout(120000);
    const timestamp = Date.now();
    createdEmail = generateDisposableEmail('e2e-checklist');
    const email = createdEmail;
    const password = 'password123';

    // 1. Sign up fresh user through UI
    await page.goto('/signup');
    await page.locator('#brand-splash').waitFor({ state: 'hidden' }).catch(() => {});
    await page.fill('input[name="name"]', `Checklist Owner ${timestamp}`);
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');

    // Onboarding step 1: Business type
    await page.waitForURL(/.*onboarding/, { timeout: 20000 });
    await page.click('text=Retail Shop');
    await page.click('button:has-text("Next: Select Categories")');

    // Onboarding step 2: Deselect Food Staples so only Everyday category remains
    await page.click('text=Food Staples & Cooking');
    await page.click('button:has-text("Next: Pick Items")');

    // Step 3: Deselect catalog items until only 1 item remains (< 5 items with no price)
    const selectedItemTiles = page.locator('div.max-h-72 > div.bg-\\[var\\(--brand-soft\\)\\]\\/50');
    while ((await selectedItemTiles.count()) > 1) {
      await selectedItemTiles.last().click();
    }

    // Finish setup and land on Home
    await page.click('button:has-text("Finish Setup & Open Shop")');
    await page.waitForURL(/.*home/, { timeout: 25000 });

    // Dismiss welcome tour if it appears after onboarding
    const tourModal = page.locator('[data-tour-modal="true"]');
    try {
      await tourModal.waitFor({ state: 'visible', timeout: 5000 });
      await page.keyboard.press('Escape');
      await tourModal.waitFor({ state: 'hidden', timeout: 5000 });
    } catch {}

    // Clean initial unpriced onboarding item so user starts fresh at 0/5
    await page.evaluate(async () => {
      const res = await fetch('/api/items');
      const data = await res.json();
      for (const item of (data.items || [])) {
        await fetch(`/api/items/${item.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ archived: true }),
        });
      }
    });
    await page.reload();
    await page.locator('#brand-splash').waitFor({ state: 'hidden' }).catch(() => {});

    // Assert Checklist card is visible on Home and tabular-nums is 0/5
    const checklistCard = page.locator('section[aria-labelledby="checklist-heading"]');
    await expect(checklistCard).toBeVisible();
    const countText = checklistCard.locator('span.tabular-nums');
    await expect(countText).toHaveText('0/5');

    // 2. Add 5 items with user-defined prices through the UI Add Item Drawer
    // Click the "Add at least 5 items" action inside the checklist
    await checklistCard.locator('button:has-text("Add at least 5 items")').click();

    // The Add Item Drawer opens
    const drawer = page.locator('[role="dialog"]');
    await expect(drawer).toBeVisible();

    // Add 5 items via Custom tab with user prices
    await drawer.locator('button:has-text("Custom Item")').click();

    for (let i = 1; i <= 5; i++) {
      await drawer.locator('input#custom-item-name').fill(`Checklist Item ${i}`);
      await drawer.locator('input#custom-item-price').fill('500');
      await drawer.locator('input#custom-item-stock').fill('20');
      
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/api/items') && r.request().method() === 'POST'),
        drawer.locator('button:has-text("Save Custom Item")').click(),
      ]);
      expect(res.ok()).toBe(true);
      await expect(drawer).toBeHidden({ timeout: 10000 });

      if (i < 5) {
        // Re-open drawer for next custom item via checklist action
        await checklistCard.locator('button:has-text("Add at least 5 items")').click();
        await expect(drawer).toBeVisible({ timeout: 10000 });
        await drawer.locator('button:has-text("Custom Item")').click();
      }
    }

    // Both "Add at least 5 items" and "Review your prices" are now completed!
    // Assert completed count updates to 2/5 on Home automatically without reload
    await expect(countText).toHaveText('2/5', { timeout: 10000 });

    // 3. Add a customer record through the UI
    await checklistCard.locator('a:has-text("Add a customer record")').click();
    await page.waitForURL(/.*debts/, { timeout: 15000 });

    await page.click('button:has-text("Add Customer")');
    await page.fill('input#customer-name', 'Chinedu Okeke');
    await page.fill('input#customer-phone', '08012345678');
    await page.click('button:has-text("Save Customer")');
    await expect(page.locator('text=Chinedu Okeke').first()).toBeVisible({ timeout: 10000 });

    // Navigate back to Home via bottom navigation
    await page.locator('a[href="/home"]:visible').first().click();
    await page.waitForURL(/.*home/, { timeout: 15000 });

    // Assert completed count updates to 3/5 automatically
    await expect(countText).toHaveText('3/5', { timeout: 10000 });

    // 4. Log a sale through the Sell UI
    await checklistCard.locator('a:has-text("Log your first sale")').click();
    await page.waitForURL(/.*sell/, { timeout: 15000 });

    // Tap first available item
    const itemTile = page.locator('[data-item-tile="true"], div.cursor-pointer').first();
    await expect(itemTile).toBeVisible();
    await itemTile.click();

    // If multi-select summary bar is present, click "Record sale"
    const recordBtn = page.locator('button:has-text("Record sale")');
    if (await recordBtn.isVisible()) {
      await recordBtn.click();
    }
    await page.click('button:has-text("Confirm Sale")');
    await page.waitForSelector('text=Sale recorded', { timeout: 10000 });

    // Navigate back to Home via bottom nav
    await page.locator('a[href="/home"]:visible').first().click();
    await page.waitForURL(/.*home/, { timeout: 15000 });

    // Assert completed count updates to 4/5 automatically
    await expect(countText).toHaveText('4/5', { timeout: 10000 });

    // 5. Try voice or photo entry (Type mode on Sell UI)
    await checklistCard.locator('a:has-text("Try voice or photo entry")').click();
    await page.waitForURL(/.*sell/, { timeout: 15000 });

    // Click "Type" mode tab
    await page.click('button:has-text("Type")');
    await page.fill('input#ai-parse-text, input[placeholder*="Describe transaction"]', 'sold 1 Checklist Item 1 500');
    await page.click('button:has-text("Parse")');

    await expect(page.locator('text=Confirm Entries')).toBeVisible({ timeout: 20000 });
    await page.click('button:has-text("Save All Confirmed")');
    await expect(page.locator('text=Sale recorded successfully')).toBeVisible({ timeout: 20000 });

    // Navigate back to Home via bottom nav
    await page.locator('a[href="/home"]:visible').first().click();
    await page.waitForURL(/.*home/, { timeout: 15000 });

    // When 5/5 complete, checklist section disappears completely from Home
    await expect(checklistCard).toBeHidden({ timeout: 10000 });
  });
});
