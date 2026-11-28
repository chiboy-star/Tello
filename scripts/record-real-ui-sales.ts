import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

async function run() {
  const screenshotDir = path.join(process.cwd(), 'tests', 'screenshots');
  if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  const timestamp = Date.now();
  const email = `real-ui-user-${timestamp}@test.tallo`;
  const password = 'RealPassword123!';
  const shopName = `Random`;
  const ownerName = `Madueke Chinemerem`;

  console.log(`Starting Real UI Flow for: ${email}`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  });
  const page = await context.newPage();

  // 1. Sign up through UI
  console.log('Navigating to /signup...');
  await page.goto('http://localhost:3000/signup');
  await page.locator('#brand-splash').waitFor({ state: 'hidden' }).catch(() => {});
  await page.fill('input[name="name"]', ownerName);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');

  // Onboarding Step 1
  console.log('Completing Onboarding...');
  await page.waitForURL(/.*onboarding/, { timeout: 20000 });
  await page.fill('input[placeholder="e.g. Mama Ngozi Provisions"]', shopName);
  await page.click('text=Retail Shop');
  await page.click('button:has-text("Next: Select Categories")');

  // Step 2: Categories
  await page.click('button:has-text("Next: Pick Items")');

  // Step 3: Finish setup with standard starter items
  await page.click('button:has-text("Finish Setup & Open Shop")');
  await page.waitForURL(/.*home/, { timeout: 25000 });
  console.log('Landed on /home');

  // 2. Set prices on /stock/prices
  console.log('Setting item prices on /stock/prices...');
  await page.goto('http://localhost:3000/stock/prices');
  await page.waitForSelector('h1', { timeout: 15000 });
  const priceInputs = page.locator('input[type="number"], input[inputmode="decimal"]');
  const count = await priceInputs.count();
  for (let i = 0; i < Math.min(count, 5); i++) {
    const input = priceInputs.nth(i);
    await input.fill('500');
    await input.dispatchEvent('blur');
  }
  await page.waitForTimeout(1000);

  // 3. Add stock on /stock so items are in stock for selling
  console.log('Adding stock via Adjust Stock dialog on /stock...');
  await page.goto('http://localhost:3000/stock');
  await page.waitForSelector('text=Stock & Inventory', { timeout: 15000 });
  const adjustBtns = page.locator('button:has-text("Adjust")');
  const adjustCount = await adjustBtns.count();
  for (let i = 0; i < Math.min(adjustCount, 3); i++) {
    await adjustBtns.nth(i).click();
    await page.waitForSelector('h3:has-text("Adjust Stock")', { timeout: 10000 });
    const qtyInput = page.locator('div[role="dialog"] input[type="number"]');
    await qtyInput.fill('50');
    const countedChip = page.locator('div[role="dialog"] button:has-text("Counted")');
    if (await countedChip.isVisible()) await countedChip.click();
    await page.click('button:has-text("Save Adjustment")');
    await page.waitForTimeout(600);
  }

  // SALE 1: Tap-sale on /sell (Cash)
  console.log('Executing Sale 1: Tap-sale on /sell...');
  await page.goto('http://localhost:3000/sell');
  await page.waitForSelector('text=Record Sale', { timeout: 15000 });
  const itemTile = page.locator('[data-item-tile="true"]:has-text("₦")').first();
  await itemTile.waitFor({ state: 'visible', timeout: 10000 });
  await itemTile.click();

  const recordBtn = page.locator('button:has-text("Record sale")');
  if (await recordBtn.isVisible()) {
    await recordBtn.click();
  }
  const [sale1Resp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/entries/commit') && r.status() === 200, { timeout: 15000 }),
    page.click('button:has-text("Confirm Sale")'),
  ]);
  console.log(`Sale 1 committed successfully (HTTP ${sale1Resp.status()})`);
  await page.waitForTimeout(500);

  // SALE 2: Quick Sell on /home (1-Tap)
  console.log('Executing Sale 2: Quick Sell on /home...');
  await page.goto('http://localhost:3000/home');
  await page.waitForSelector('h1:has-text("Good ")', { timeout: 15000 });
  const quickSellBtn = page.locator('[data-quick-sell-tile="true"]').first();
  await quickSellBtn.waitFor({ state: 'visible', timeout: 10000 });
  const [sale2Resp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/entries/commit') && r.status() === 200, { timeout: 15000 }),
    quickSellBtn.click(),
  ]);
  console.log(`Sale 2 committed successfully via Quick Sell (HTTP ${sale2Resp.status()})`);
  await page.waitForTimeout(500);

  // SALE 3: Credit sale to a customer on /sell
  console.log('Executing Sale 3: Credit sale on /sell...');
  await page.goto('http://localhost:3000/sell');
  await page.waitForSelector('text=Record Sale', { timeout: 15000 });
  const creditItemTile = page.locator('[data-item-tile="true"]:has-text("₦")').first();
  await creditItemTile.click();
  if (await recordBtn.isVisible()) {
    await recordBtn.click();
  }
  await page.locator('button:has-text("Credit"), button:has-text("credit")').first().click();
  const custNameInput = page.locator('input[placeholder*="customer name" i], input[placeholder*="Customer" i]').first();
  await custNameInput.fill('Alhaji Musa (Credit Customer)');
  const [sale3Resp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/entries/commit') && r.status() === 200, { timeout: 15000 }),
    page.click('button:has-text("Confirm Sale")'),
  ]);
  console.log(`Sale 3 committed successfully via Credit (HTTP ${sale3Resp.status()})`);
  await page.waitForTimeout(500);

  // Navigate back to /home and capture Home screenshot
  console.log('Capturing Home screenshot...');
  await page.goto('http://localhost:3000/home');
  await page.waitForSelector('h1:has-text("Good ")', { timeout: 15000 });
  await page.waitForTimeout(1000); // Allow numbers to settle
  const screenshotPath = path.join(screenshotDir, 'home-real-ui-sales.png');
  await page.screenshot({ path: screenshotPath, fullPage: true });
  console.log(`Saved screenshot to ${screenshotPath}`);

  // Fetch /api/dashboard for this session
  const cookies = await context.cookies();
  const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const dashRes = await fetch('http://localhost:3000/api/dashboard', {
    headers: { Cookie: cookieHeader },
  });
  const dashData = await dashRes.json();
  const dashJsonPath = path.join(screenshotDir, 'dashboard-real-ui.json');
  fs.writeFileSync(dashJsonPath, JSON.stringify(dashData, null, 2), 'utf8');
  console.log(`Saved dashboard response to ${dashJsonPath}`);

  // Fetch actual rows from entries for this user
  let serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey && fs.existsSync('.env.local')) {
    const envContent = fs.readFileSync('.env.local', 'utf8');
    const match = envContent.match(/SUPABASE_SERVICE_ROLE_KEY=([^\r\n]+)/);
    if (match) serviceKey = match[1].trim();
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://gksaxxvxzzpgamnwsczl.supabase.co';
  if (serviceKey) {
    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    // Get user id from profiles table by email
    const { data: users } = await adminClient.auth.admin.listUsers();
    const createdUser = users?.users?.find((u) => u.email === email);
    if (createdUser) {
      const { data: entries } = await adminClient
        .from('entries')
        .select('*')
        .eq('user_id', createdUser.id)
        .order('occurred_at', { ascending: true });
      const entriesPath = path.join(screenshotDir, 'entries-real-ui.json');
      fs.writeFileSync(entriesPath, JSON.stringify(entries, null, 2), 'utf8');
      console.log(`Saved ${entries?.length || 0} entries rows to ${entriesPath}`);
    }
  }

  await browser.close();
  console.log('Real UI flow completed successfully!');
}

run().catch((err) => {
  console.error('Error in real UI flow:', err);
  process.exit(1);
});
