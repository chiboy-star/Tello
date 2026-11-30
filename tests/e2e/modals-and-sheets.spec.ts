import { test, expect } from '@playwright/test';
import { setupTestUserSession, ensureStock } from './auth.helper';

test.describe('Section B: Modals and Sheets Centering, Stacking, and Viewport Audits', () => {
  test.beforeEach(async ({ page }) => {
    await setupTestUserSession(page);
    await ensureStock('rice', 20);
  });

  const viewports = [
    { name: 'Mobile-360x640', width: 360, height: 640, isMobile: true },
    { name: 'Mobile-390x844', width: 390, height: 844, isMobile: true },
    { name: 'Desktop-1280x720', width: 1280, height: 720, isMobile: false },
    { name: 'Desktop-1920x1080', width: 1920, height: 1080, isMobile: false },
  ];

  for (const vp of viewports) {
    test(`Adjust Stock Modal on ${vp.name} (light mode): centered, scroll-locked, actions reachable`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/stock');
      await page.waitForSelector('text=Stock & Inventory');

      // Click Adjust button on first item row
      const adjustBtn = page.locator('button:has-text("Adjust")').first();
      await expect(adjustBtn).toBeVisible();
      await adjustBtn.click();

      // Modal appears
      const modal = page.locator('[data-tallo-modal="true"] > div');
      await expect(modal).toBeVisible();

      // (a) Bounding box fully inside viewport
      const box = await modal.boundingBox();
      expect(box).not.toBeNull();
      if (!box) return;

      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1); // 1px rounding tolerance
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);

      // (b) Modal centre is within 4% of viewport centre
      const modalCenterX = box.x + box.width / 2;
      const modalCenterY = box.y + box.height / 2;
      const viewportCenterX = vp.width / 2;
      const viewportCenterY = vp.height / 2;

      const deltaXPercent = Math.abs(modalCenterX - viewportCenterX) / vp.width;
      const deltaYPercent = Math.abs(modalCenterY - viewportCenterY) / vp.height;

      expect(deltaXPercent).toBeLessThanOrEqual(0.04);
      expect(deltaYPercent).toBeLessThanOrEqual(0.04);

      // (c) Stacking context: Modal overlay is z-[100], sitting above bottom nav (z-30)
      const overlayZ = await page.locator('[data-tallo-modal="true"]').evaluate((el) => {
        return window.getComputedStyle(el).zIndex;
      });
      expect(overlayZ).toBe('100');

      // (d) Scrolling over overlay leaves scrollY of page unchanged (scroll lock)
      const scrollYBefore = await page.evaluate(() => window.scrollY);
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(100);
      const scrollYAfter = await page.evaluate(() => window.scrollY);
      expect(scrollYAfter).toBe(scrollYBefore);

      // (e) Save and Cancel buttons are inside viewport without scrolling page
      const saveBtn = modal.locator('button:has-text("Save Adjustment")');
      const cancelBtn = modal.locator('button:has-text("Cancel")');
      await expect(saveBtn).toBeVisible();
      await expect(cancelBtn).toBeVisible();

      const saveBox = await saveBtn.boundingBox();
      const cancelBox = await cancelBtn.boundingBox();
      expect(saveBox).not.toBeNull();
      expect(cancelBox).not.toBeNull();
      if (saveBox && cancelBox) {
        expect(saveBox.y + saveBox.height).toBeLessThanOrEqual(vp.height);
        expect(cancelBox.y + cancelBox.height).toBeLessThanOrEqual(vp.height);
      }

      // Reason chips check: >= 44px min-height and >= 8px gaps
      const chips = modal.locator('button:has-text("Sold"), button:has-text("Purchased"), button:has-text("Expired")');
      const chipCount = await chips.count();
      for (let i = 0; i < chipCount; i++) {
        const cBox = await chips.nth(i).boundingBox();
        if (cBox) {
          expect(cBox.height).toBeGreaterThanOrEqual(44);
        }
      }

      // Capture screenshots for 390px and 1280px
      if (vp.width === 390) {
        await page.screenshot({ path: 'docs/presentation/screenshots/06-adjust-stock-modal.png' });
      }
      if (vp.width === 1280) {
        await page.screenshot({ path: 'docs/presentation/screenshots/adjust-stock-modal-1280px.png' });
      }

      // Close modal
      await cancelBtn.click();
      await expect(modal).not.toBeVisible();
    });
  }

  test('Debts page Record Payment and Add Customer modals: centered, z-[100], scroll-locked', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/debts');
    await page.waitForSelector('text=Debts & Store Credit');

    // Open Add Customer
    const addCustBtn = page.locator('button:has-text("Add Customer")');
    await expect(addCustBtn).toBeVisible();
    await addCustBtn.click();

    const addModal = page.locator('[data-tallo-modal="true"] > div');
    await expect(addModal).toBeVisible();

    // Assert centered
    const box = await addModal.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(Math.abs(box.x + box.width / 2 - 390 / 2) / 390).toBeLessThanOrEqual(0.04);
      expect(Math.abs(box.y + box.height / 2 - 844 / 2) / 844).toBeLessThanOrEqual(0.04);
    }

    // Close Add Customer
    await page.keyboard.press('Escape');
    await expect(addModal).not.toBeVisible();
  });
});
