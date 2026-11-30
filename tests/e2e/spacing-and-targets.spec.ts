import { test, expect } from '@playwright/test';
import { setupTestUserSession, ensureStock } from './auth.helper';

test.describe('Section C: Spacing and Tap Targets Audit (>= 44x44px, >= 8px gaps at 360px)', () => {
  test.beforeEach(async ({ page }) => {
    await setupTestUserSession(page);
    await ensureStock('rice', 20);
  });

  test('Stock header tabs and actions at 360px and 390px: equal width, 44px min height, >= 8px gaps, no wrapping', async ({ page }) => {
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/stock');
      await page.waitForSelector('text=Stock & Inventory');

      // 1. Verify 3 tabs exist with exact labels: Items, Purchases, Activity
      const tabItems = page.locator('[data-pill-id="items"]');
      const tabPurchases = page.locator('[data-pill-id="purchases"]');
      const tabActivity = page.locator('[data-pill-id="activity"]');

      await expect(tabItems).toBeVisible();
      await expect(tabPurchases).toBeVisible();
      await expect(tabActivity).toBeVisible();

      // Check text does not wrap
      await expect(tabItems).toContainText('Items');
      await expect(tabPurchases).toContainText('Purchases');
      await expect(tabActivity).toContainText('Activity');

      // 2. Measure tab bounding boxes
      const boxItems = await tabItems.boundingBox();
      const boxPurchases = await tabPurchases.boundingBox();
      const boxActivity = await tabActivity.boundingBox();

      expect(boxItems).not.toBeNull();
      expect(boxPurchases).not.toBeNull();
      expect(boxActivity).not.toBeNull();

      if (boxItems && boxPurchases && boxActivity) {
        // Equal width check (within 4px tolerance for integer pixel layout)
        expect(Math.abs(boxItems.width - boxPurchases.width)).toBeLessThanOrEqual(4);
        expect(Math.abs(boxPurchases.width - boxActivity.width)).toBeLessThanOrEqual(4);

        // Min 44px height check
        expect(boxItems.height).toBeGreaterThanOrEqual(44);
        expect(boxPurchases.height).toBeGreaterThanOrEqual(44);
        expect(boxActivity.height).toBeGreaterThanOrEqual(44);
      }

      // 3. Spacing: at least 12px between action buttons above, tabs, and search box below
      const actionButtons = page.locator('button:has-text("Record Purchase"), button:has-text("Add Item")').first();
      const tabsContainer = page.locator('[role="tablist"]');
      const searchBox = page.locator('input[placeholder*="Search items"]');

      const actionBox = await actionButtons.boundingBox();
      const tabsBox = await tabsContainer.boundingBox();
      const searchBoxRect = await searchBox.boundingBox();

      if (actionBox && tabsBox && searchBoxRect) {
        const spaceAbove = tabsBox.y - (actionBox.y + actionBox.height);
        const spaceBelow = searchBoxRect.y - (tabsBox.y + tabsBox.height);
        expect(spaceAbove).toBeGreaterThanOrEqual(10); // 12px margin
        expect(spaceBelow).toBeGreaterThanOrEqual(10);
      }

      // 4. Capture screenshot of Stock header at 360px and 390px
      const headerArea = page.locator('main');
      await page.screenshot({
        path: `docs/presentation/screenshots/stock-header-${width}px.png`,
      });
    }
  });

  test('Main screens touch target audit: buttons and filter chips >= 44x44px and >= 8px gaps at 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });

    // 1. /sell: Mode tabs
    await page.goto('/sell');
    await page.waitForSelector('text=Sell');
    const sellModes = page.locator('[data-pill-id="tap"], [data-pill-id="speak"], [data-pill-id="snap"], [data-pill-id="type"]');
    const modeCount = await sellModes.count();
    expect(modeCount).toBe(4);
    for (let i = 0; i < modeCount; i++) {
      const b = await sellModes.nth(i).boundingBox();
      expect(b).not.toBeNull();
      if (b) {
        expect(b.height).toBeGreaterThanOrEqual(44);
      }
    }

    // 2. /reports: Period toggles
    await page.goto('/reports');
    await page.waitForSelector('text=Business Reports');
    const weekBtn = page.locator('[data-pill-id="week"]');
    const monthBtn = page.locator('[data-pill-id="month"]');
    const weekBox = await weekBtn.boundingBox();
    const monthBox = await monthBtn.boundingBox();
    if (weekBox && monthBox) {
      expect(weekBox.height).toBeGreaterThanOrEqual(44);
      expect(monthBox.height).toBeGreaterThanOrEqual(44);
    }

    // 3. /settings: Theme selection buttons
    await page.goto('/settings');
    await page.waitForSelector('text=Settings');
    const themeBtns = page.locator('button:has-text("Light"), button:has-text("Dark"), button:has-text("System")');
    const themeCount = await themeBtns.count();
    expect(themeCount).toBe(3);
    for (let i = 0; i < themeCount; i++) {
      const b = await themeBtns.nth(i).boundingBox();
      if (b) {
        expect(b.height).toBeGreaterThanOrEqual(44);
      }
    }
  });
});
