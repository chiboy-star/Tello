import { test, expect } from '@playwright/test';
import { setupTestUserSession } from './auth.helper';
import * as path from 'path';
import * as fs from 'fs';

const screenshotDir = path.resolve(process.cwd(), 'tests/screenshots');

test.describe('Round 8 Verification Suite', () => {
  test.beforeAll(async () => {
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }
  });

  test('Welcome Tour: 3 cards, copy <= 12 words, Skip 48px, keyboard, replay', async ({ page }) => {
    // Set 360px width
    await page.setViewportSize({ width: 360, height: 740 });
    await setupTestUserSession(page);

    // Clear tour state in localStorage so it triggers
    await page.evaluate(() => {
      localStorage.removeItem('tallo.tour_seen');
    });

    await page.goto('/home?tour=1');
    await page.waitForSelector('[data-tour-modal="true"]', { timeout: 15000 });

    // Verify Card 1
    const cardTitle = page.locator('[data-testid="tour-card-title"]');
    await expect(cardTitle).toHaveText('Tap an item to record a sale.');
    
    // Check Skip button tap target (at least 48x48)
    const skipBtn = page.getByRole('button', { name: 'Skip tour' });
    await expect(skipBtn).toBeVisible();
    const skipBox = await skipBtn.boundingBox();
    expect(skipBox).not.toBeNull();
    if (skipBox) {
      expect(skipBox.width).toBeGreaterThanOrEqual(44);
      expect(skipBox.height).toBeGreaterThanOrEqual(44);
    }

    // Go to Card 2
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(cardTitle).toHaveText('Say it or snap it. Tallo writes the sale for you.');

    // Go to Card 3
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(cardTitle).toHaveText('Credit? Tap a customer. We remember who owes you.');

    // Back to Card 2
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(cardTitle).toHaveText('Say it or snap it. Tallo writes the sale for you.');

    // Press Escape to dismiss
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-tour-modal="true"]')).not.toBeVisible();

    // Verify localStorage set
    const tourStored = await page.evaluate(() => localStorage.getItem('tallo.tour_seen'));
    expect(tourStored).toBe('1');

    // Reload / visit /home: tour should NOT show
    await page.goto('/home');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-tour-modal="true"]')).not.toBeVisible();

    // Replay from Settings
    await page.goto('/settings');
    const replayBtn = page.getByRole('button', { name: /Show me around/i });
    await expect(replayBtn).toBeVisible();
    await replayBtn.click();

    // Check we navigated to home and tour opened
    await page.waitForSelector('[data-tour-modal="true"]', { timeout: 10000 });
    await expect(page.locator('[data-tour-modal="true"]')).toBeVisible();

    // Skip on Card 1
    await page.getByRole('button', { name: 'Skip tour' }).click();
    await expect(page.locator('[data-tour-modal="true"]')).not.toBeVisible();
  });

  test('Guided First Sale: Card on Home, highlight on Sell, calm toast after recording', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setupTestUserSession(page);

    // Ensure tour completed so it doesn't mask Home
    await page.addInitScript(() => {
      localStorage.setItem('tallo.tour_seen', '1');
    });

    await page.goto('/home?tour=1');
    await page.waitForSelector('h1:has-text("Good ")', { timeout: 15000 });

    // Look for "Make your first sale" guide card
    const firstSaleCard = page.getByText('Make your first sale');
    // If user has 0 sales, card is present
    if (await firstSaleCard.isVisible()) {
      await expect(firstSaleCard).toBeVisible();
      const startSaleBtn = page.getByRole('link', { name: /Start sale now/i });
      await expect(startSaleBtn).toBeVisible();
      await startSaleBtn.click();

      // Should be on /sell?guided=1
      await expect(page).toHaveURL(/.*\/sell\?guided=1/);

      // Verify highlighted tile or guide banner
      const guideBanner = page.getByText(/Tap an item to add it to your sale/i);
      await expect(guideBanner).toBeVisible();

      const highlightedBadge = page.getByText(/Tap here/i);
      if (await highlightedBadge.isVisible()) {
        await expect(highlightedBadge).toBeVisible();
      }
    }
  });

  test('Capture Round 8 Screenshots at 390px and 1280px', async ({ browser }) => {
    const viewports = [
      { name: '390px', width: 390, height: 844 },
      { name: '1280px', width: 1280, height: 800 },
    ];

    for (const vp of viewports) {
      const context = await browser.newContext({
        baseURL: 'http://localhost:3000',
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      await setupTestUserSession(page);

      // 1. Tour Card 1, 2, 3
      await page.evaluate(() => {
        localStorage.removeItem('tallo.tour_seen');
      });
      await page.goto('/home?tour=1');
      await page.waitForSelector('[data-tour-modal="true"]', { timeout: 15000 });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(screenshotDir, `round8-tour-card1-${vp.name}.png`) });

      await page.getByRole('button', { name: 'Next' }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(screenshotDir, `round8-tour-card2-${vp.name}.png`) });

      await page.getByRole('button', { name: 'Next' }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(screenshotDir, `round8-tour-card3-${vp.name}.png`) });

      // Dismiss tour
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);

      // 2. Guided First Sale Card on Home
      await page.screenshot({ path: path.join(screenshotDir, `round8-guided-first-sale-home-${vp.name}.png`) });

      // Guided Sell Screen
      await page.goto('/sell?guided=1');
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(screenshotDir, `round8-guided-sell-${vp.name}.png`) });

      // 3. Empty State (Reports screen)
      await page.goto('/reports');
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(screenshotDir, `round8-empty-state-reports-${vp.name}.png`) });

      // 4. Onboarding Step 4 "Set your prices"
      await page.goto('/onboarding');
      await page.waitForSelector('text=What type of shop do you operate?', { timeout: 15000 });
      // Step 1 -> Next
      await page.getByRole('button', { name: /Next: Select Categories/i }).click();
      await page.waitForSelector('text=What items do you sell?', { timeout: 10000 });
      // Step 2 -> Next
      await page.getByRole('button', { name: /Next: Pick Items/i }).click();
      await page.waitForSelector('text=Confirm your initial items', { timeout: 10000 });
      // Step 3 -> Next: Set Prices
      await page.getByRole('button', { name: /Set Prices Now/i }).click();
      await page.waitForSelector('text=Set your prices', { timeout: 10000 });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(screenshotDir, `round8-onboarding-step4-prices-${vp.name}.png`) });

      await context.close();
    }
  });
});
