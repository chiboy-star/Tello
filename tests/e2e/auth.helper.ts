import { Page, expect } from '@playwright/test';

export interface TestUser {
  email: string;
  name: string;
}

/**
 * Creates and logs in a dedicated test user through the UI, finishing onboarding.
 */
export const TEST_USER: TestUser = {
  email: 'e2e-tester@tallo.app',
  name: 'E2E Tester',
};

export async function ensureStock(_itemName?: string, _minQty: number = 20) {
  try {
    const dotenv = await import('dotenv');
    dotenv.config({ path: '.env.local' });
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey) {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: usersData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 100 });
      const targetUser = usersData?.users?.find((u) => u.email === TEST_USER.email);
      const targetUserId = targetUser?.id || '572f37a7-2eb6-4852-8ec5-b8e8bfdcc8b3';

      await supabase
        .from('items')
        .update({ current_qty: 100 })
        .eq('user_id', targetUserId)
        .lt('current_qty', 20);

      // Ensure "Rice" exists with stock so AI parse tests can commit sales
      const { data: existingRice } = await supabase
        .from('items')
        .select('id')
        .eq('user_id', targetUserId)
        .ilike('name', 'rice')
        .maybeSingle();

      if (!existingRice) {
        await supabase.from('items').insert({
          user_id: targetUserId,
          name: 'Rice',
          category: 'food',
          unit: 'derica',
          current_qty: 100,
          sell_price_minor: 250000,
        });
      } else {
        await supabase
          .from('items')
          .update({ current_qty: 100 })
          .eq('id', existingRice.id);
      }

      const { data: entries } = await supabase
        .from('entries')
        .select('id')
        .eq('user_id', targetUserId)
        .order('occurred_at', { ascending: false });
      if (entries && entries.length > 50) {
        const toDelete = entries.slice(20).map((e) => e.id);
        await supabase.from('entries').delete().in('id', toDelete);
      }
    }
  } catch (err) {
    console.warn('ensureStock warning:', err);
  }
}

/**
 * Logs in the dedicated confirmed test user through the UI and lands on /home.
 */
export async function setupTestUserSession(page: Page): Promise<TestUser> {
  const email = TEST_USER.email;
  if (process.env.E2E_ALLOW_REMOTE !== '1' || !email.toLowerCase().endsWith('@tallo.app')) {
    throw new Error(
      `E2E safety guard: Refusing to run tests against remote DB without E2E_ALLOW_REMOTE=1 and target user ending with @tallo.app (current: "${email}")`
    );
  }
  await ensureStock();
  const password = 'password123';

  // Suppress splash and tour during functional setup
  await page.context().addInitScript(() => {
    try {
      sessionStorage.setItem('tallo.splash.session', '1');
      localStorage.setItem('tallo.tour_seen', '1');
    } catch {}
  });

  // Direct login with confirmed test account
  await page.goto('/login');
  await page.locator('#brand-splash').waitFor({ state: 'hidden' }).catch(() => {});
  await page.waitForSelector('input[type="email"]', { state: 'visible' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');

  try {
    await expect(page).toHaveURL(/.*home/, { timeout: 15000 });
  } catch (err) {
    const alert = page.locator('div[role="alert"]');
    if (await alert.isVisible()) {
      const msg = await alert.textContent();
      console.warn(`[auth.helper] Login alert: "${msg}". Waiting 3s and retrying submit...`);
      await page.waitForTimeout(3000);
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(/.*home/, { timeout: 20000 });
    } else {
      throw err;
    }
  }

  return TEST_USER;
}

/**
 * Clears session cookies after tests without deleting the persistent test user.
 */
export async function teardownTestUser(page: Page) {
  try {
    await page.context().clearCookies();
  } catch (err) {
    console.warn('Teardown test user warning:', err);
  }
}

/**
 * Generates a disposable test user email matching the safe disposable pattern.
 */
export function generateDisposableEmail(prefix = 'e2e'): string {
  const timestamp = Date.now();
  const rand = Math.random().toString(36).substring(2, 7);
  return `${prefix}-${timestamp}-${rand}@tallo-test.invalid`;
}

/**
 * Safely deletes a disposable test user from Supabase auth and cascades all rows.
 * Refuses to delete any non-test domain.
 */
export async function cleanupUserByEmail(email: string): Promise<void> {
  const isSafeDisposable =
    email.endsWith('@tallo-test.invalid') ||
    email.endsWith('@example.com');

  if (!isSafeDisposable) {
    console.warn(`[cleanupUserByEmail] Refusing to delete non-disposable user: "${email}"`);
    return;
  }

  try {
    const dotenv = await import('dotenv');
    dotenv.config({ path: '.env.local' });
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) return;

    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: { users }, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 100 });
    if (error || !users) return;

    const target = users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (target) {
      await supabase.auth.admin.deleteUser(target.id);
      console.log(`[cleanupUserByEmail] Cleaned up disposable user ${email} (${target.id})`);
    }
  } catch (err) {
    console.warn(`[cleanupUserByEmail] Teardown warning for ${email}:`, err);
  }
}
