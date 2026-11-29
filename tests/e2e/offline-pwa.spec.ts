import { test, expect } from '@playwright/test';
import { setupTestUserSession, teardownTestUser } from './auth.helper';

test.describe('E2E #8 & #11: PWA Service Worker & Offline Queue', () => {
  test('PWA manifest is valid and accessible', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBeTruthy();
    const manifest = await res.json();
    expect(manifest.name).toBe('Tallo');
    expect(manifest.short_name).toBe('Tallo');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/home');
  });

  test('offline fallback page renders cleanly', async ({ page }) => {
    await page.goto('/offline');
    await expect(page.getByRole('heading', { name: 'You are offline' })).toBeVisible();
  });

  test('E2E #8: Authenticated tap-sell while offline queues, shows "1 waiting to sync", and flushes once online with no duplicates', async ({ page }) => {
    test.setTimeout(60000);
    await setupTestUserSession(page);

    try {
      await page.goto('/sell');
      await page.waitForSelector('h1:has-text("Record Sale")', { timeout: 10000 });

      // Count initial entries before the offline sale
      const initRes = await page.request.get('/api/entries?limit=100');
      const initData = await initRes.json();
      const initialCount = (initData.entries || []).length;

      // 1. Simulate going offline
      await page.context().setOffline(true);

      // 2. Tap-sell an in-stock priced item
      const itemCard = page.locator('[data-item-tile="true"]:not(:has-text("Set price"))').first();
      await expect(itemCard).toBeVisible();
      await itemCard.click();

      // If multi-select summary bar is present, click "Record sale" first
      const recordSummaryBtn = page.locator('button:has-text("Record sale")');
      if (await recordSummaryBtn.isVisible()) {
        await recordSummaryBtn.click();
      }

      await page.click('button:has-text("Confirm Sale")');

      // 3. Assert top banner displays waiting to send
      const syncBanner = page.locator('text=/1 waiting to (send|sync)/');
      await expect(syncBanner).toBeVisible({ timeout: 5000 });

      // 4. Restore online connection and wait for observable queue flush condition
      await page.context().setOffline(false);

      // Observable condition 1: sync banner disappears once queue is flushed
      await expect(page.locator('text=/(waiting to send|waiting to sync)/')).not.toBeVisible({ timeout: 20000 });

      // Observable condition 2: exactly one new entry is committed to /api/entries
      await expect.poll(async () => {
        try {
          const res = await page.request.get('/api/entries?limit=100');
          if (!res.ok()) return -1;
          const data = await res.json();
          return (data.entries || []).length;
        } catch {
          return -1;
        }
      }, { timeout: 20000, intervals: [500, 1000] }).toBe(initialCount + 1);

      // Verify no duplicate batch_id in entries
      const res = await page.request.get('/api/entries?limit=100');
      const data = await res.json();
      const updatedEntries = data.entries || [];
      const batchIds = updatedEntries.map((e: any) => e.batch_id);
      const uniqueBatches = new Set(batchIds);
      expect(uniqueBatches.size).toBe(batchIds.length);
    } finally {
      await page.context().setOffline(false);
      await teardownTestUser(page);
    }
  });
});
