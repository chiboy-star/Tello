import { test, expect } from '@playwright/test';
import { setupTestUserSession, ensureStock } from './auth.helper';
import * as path from 'path';
import * as fs from 'fs';

const presentationDir = path.resolve(process.cwd(), 'docs/presentation/screenshots');
const artifactDir = 'C:/Users/chine/.gemini/antigravity/brain/8c9950db-abe9-4b99-8e03-3cccbd114140';

test.describe('Section A: Interactive Guided Tour E2E Suite', () => {
  test.beforeAll(async () => {
    if (!fs.existsSync(presentationDir)) {
      fs.mkdirSync(presentationDir, { recursive: true });
    }
  });

  test.beforeEach(async ({ page }) => {
    await setupTestUserSession(page);
  });

  test('Guided Tour: Complete 7-step flow, real element clicks, checklist ticks, resume, replay', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Reset tour state in localStorage and trigger start
    await page.evaluate(() => {
      localStorage.removeItem('tallo.tour_seen');
      localStorage.setItem('tallo.tour_step', '1');
    });

    await page.goto('/home');
    await page.waitForSelector('[data-tour-active="true"]', { timeout: 15000 });

    // STEP 1: Home Revenue
    const tooltip = page.locator('[data-testid="tour-tooltip"]');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('Step 1 of 7');
    await expect(tooltip).toContainText("This is today's money and credit.");

    // Check Skip guide button tap target (at least 44x44, target 48x48)
    const skipGuideBtn = page.getByTestId('tour-skip-guide-button');
    const skipBox = await skipGuideBtn.boundingBox();
    expect(skipBox).not.toBeNull();
    if (skipBox) {
      expect(skipBox.width).toBeGreaterThanOrEqual(44);
      expect(skipBox.height).toBeGreaterThanOrEqual(44);
    }

    // Check spotlight ring bounding box matches target within 4px
    const targetEl = page.locator('[data-tour="home-revenue"]');
    const spotlightRing = page.getByTestId('tour-spotlight-ring');
    await expect(spotlightRing).toBeVisible();
    const tBox = await targetEl.boundingBox();
    const rBox = await spotlightRing.boundingBox();
    expect(tBox).not.toBeNull();
    expect(rBox).not.toBeNull();
    if (tBox && rBox) {
      expect(Math.abs(rBox.x - (tBox.x - 4))).toBeLessThanOrEqual(4);
      expect(Math.abs(rBox.y - (tBox.y - 4))).toBeLessThanOrEqual(4);
    }

    // Capture Step 1 on 390px
    await page.screenshot({ path: path.join(presentationDir, 'round9-tour-step1-390px.png') });
    await page.screenshot({ path: path.join(artifactDir, 'round9-tour-step1-390px.png') });

    // Advance to Step 2 via Next
    await page.getByTestId('tour-next-step-button').click();

    // STEP 2: Sell Button Spotlight
    await expect(tooltip).toContainText('Step 2 of 7');
    await expect(tooltip).toContainText('Tap Sell to record anything.');

    // Real element tap: tap the highlighted Sell link
    const sellNavBtn = page.locator('a[data-tour="nav-sell"]:visible');
    await sellNavBtn.click();

    // Automatically advances to Step 3 upon navigation to /sell
    await page.waitForURL('**/sell');
    await expect(tooltip).toContainText('Step 3 of 7');
    await expect(tooltip).toContainText('Tap any item to sell.');

    // Capture Step 3 on 390px
    await page.screenshot({ path: path.join(presentationDir, 'round9-tour-step3-390px.png') });
    await page.screenshot({ path: path.join(artifactDir, 'round9-tour-step3-390px.png') });

    // Real element tap: tap the highlighted first item tile
    const firstItemTile = page.locator('[data-tour="sell-first-item"]');
    await expect(firstItemTile).toBeVisible();
    await firstItemTile.click();

    // Automatically advances to Step 4 when item is selected
    await expect(tooltip).toContainText('Step 4 of 7');
    await expect(tooltip).toContainText('Tap Save to finish the sale.');

    // Capture Step 4 on 390px
    await page.screenshot({ path: path.join(presentationDir, 'round9-tour-step4-390px.png') });
    await page.screenshot({ path: path.join(artifactDir, 'round9-tour-step4-390px.png') });

    // Real element tap: tap Save / Record sale button
    const recordSaleBtn = page.locator('[data-tour="sell-save-button"]').first();
    await recordSaleBtn.click();

    // If bottom drawer opened, click confirm sale inside drawer
    const drawerConfirmBtn = page.locator('button[data-tour="sell-save-button"]').last();
    if (await drawerConfirmBtn.isVisible()) {
      await drawerConfirmBtn.click();
    }

    // Automatically advances to Step 5: Undo Toast
    await expect(tooltip).toContainText('Step 5 of 7');
    await expect(tooltip).toContainText('Made a mistake? Tap Undo.');

    // Advance to Step 6 (navigates to /stock) via Next button
    await page.getByTestId('tour-next-step-button').click();
    await page.waitForURL('**/stock');

    // STEP 6: Stock Days Left
    await expect(tooltip).toContainText('Step 6 of 7');
    await expect(tooltip).toContainText('See what runs out soon.');

    // Capture Step 6 on 390px
    await page.screenshot({ path: path.join(presentationDir, 'round9-tour-step6-390px.png') });
    await page.screenshot({ path: path.join(artifactDir, 'round9-tour-step6-390px.png') });

    // Advance to Step 7
    await page.getByTestId('tour-next-step-button').click();
    await page.waitForURL('**/debts');

    // STEP 7: Debts
    await expect(tooltip).toContainText('Step 7 of 7');
    await expect(tooltip).toContainText('Track who owes you money.');

    // Advance to Step 8: Final Completion Card
    await page.getByTestId('tour-next-step-button').click();

    // STEP 8: Final Card
    const finishModal = page.locator('div[role="dialog"][aria-labelledby="tour-complete-title"]');
    await expect(finishModal).toBeVisible();
    await expect(finishModal).toContainText("You're all set!");

    // Click finish button
    await page.getByTestId('tour-finish-button').click();
    await expect(finishModal).not.toBeVisible();
    await expect(page.locator('[data-tour-active="true"]')).not.toBeVisible();

    // Verify localStorage reflects completion
    const tourStepVal = await page.evaluate(() => localStorage.getItem('tallo.tour_step'));
    expect(tourStepVal).toBe('-1');
  });

  test('Desktop (1280px): Captures tour screenshots for Steps 1, 3, 4, 6', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Desktop screenshot test only runs on Desktop viewport');
    await page.setViewportSize({ width: 1280, height: 800 });

    // Start Step 1
    await page.evaluate(() => {
      localStorage.removeItem('tallo.tour_seen');
      localStorage.setItem('tallo.tour_step', '1');
    });

    await page.goto('/home');
    await page.waitForSelector('[data-tour-active="true"]', { timeout: 15000 });
    await page.screenshot({ path: path.join(presentationDir, 'round9-tour-step1-1280px.png') });
    await page.screenshot({ path: path.join(artifactDir, 'round9-tour-step1-1280px.png') });

    // Jump to Step 3 on /sell
    await page.evaluate(() => {
      localStorage.setItem('tallo.tour_step', '3');
    });
    await page.goto('/sell');
    await page.waitForSelector('[data-tour="sell-first-item"]', { timeout: 15000 });
    await page.screenshot({ path: path.join(presentationDir, 'round9-tour-step3-1280px.png') });
    await page.screenshot({ path: path.join(artifactDir, 'round9-tour-step3-1280px.png') });

    // Tap first item to reach Step 4
    await page.locator('[data-tour="sell-first-item"]').click();
    await page.waitForSelector('[data-tour="sell-save-button"]');
    await page.screenshot({ path: path.join(presentationDir, 'round9-tour-step4-1280px.png') });
    await page.screenshot({ path: path.join(artifactDir, 'round9-tour-step4-1280px.png') });

    // Jump to Step 6 on /stock
    await page.evaluate(() => {
      localStorage.setItem('tallo.tour_step', '6');
    });
    await page.goto('/stock');
    await page.waitForSelector('[data-tour-active="true"]', { timeout: 15000 });
    await page.screenshot({ path: path.join(presentationDir, 'round9-tour-step6-1280px.png') });
    await page.screenshot({ path: path.join(artifactDir, 'round9-tour-step6-1280px.png') });
  });

  test('Skip guide immediately dismisses and persists completed status', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      localStorage.removeItem('tallo.tour_seen');
      localStorage.setItem('tallo.tour_step', '1');
    });

    await page.goto('/home');
    await page.waitForSelector('[data-tour-active="true"]');

    // Click Skip guide
    await page.getByTestId('tour-skip-guide-button').click();
    await expect(page.locator('[data-tour-active="true"]')).not.toBeVisible();

    const tourStep = await page.evaluate(() => localStorage.getItem('tallo.tour_step'));
    expect(tourStep).toBe('-1');

    // Reloading home does not show tour again
    await page.reload();
    await expect(page.locator('[data-tour-active="true"]')).not.toBeVisible();
    await expect(page.getByTestId('continue-guide-chip')).not.toBeVisible();
  });

  test('Resume from reload: maintains current step upon page refresh', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      localStorage.setItem('tallo.tour_step', '3');
    });

    await page.goto('/sell');
    await page.waitForSelector('[data-tour-active="true"]');
    const tooltip = page.locator('[data-testid="tour-tooltip"]');
    await expect(tooltip).toContainText('Step 3 of 7');

    // Refresh page
    await page.reload();
    await page.waitForSelector('[data-tour-active="true"]');
    await expect(tooltip).toContainText('Step 3 of 7');
  });

  test('Settings replay: "Show me around" restarts tour from Step 1', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      localStorage.setItem('tallo.tour_seen', '1');
      localStorage.setItem('tallo.tour_step', '-1');
    });

    await page.goto('/settings');
    const showMeBtn = page.getByRole('button', { name: 'Show me around' });
    await showMeBtn.click();

    await page.waitForURL('**/home');
    await page.waitForSelector('[data-tour-active="true"]');
    const tooltip = page.locator('[data-testid="tour-tooltip"]');
    await expect(tooltip).toContainText('Step 1 of 7');
  });
});
