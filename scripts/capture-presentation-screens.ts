/**
 * scripts/capture-presentation-screens.ts
 *
 * Captures 10 ultra-clean presentation screenshots at 390x844 (deviceScaleFactor: 3),
 * plus an elegant contact-sheet.png and README.md.
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { chromium } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';
import { seedDemoShop } from './seed-demo-shop';

const presentationDir = path.resolve(process.cwd(), 'docs/presentation/screenshots');
const artifactDir = 'C:/Users/chine/.gemini/antigravity/brain/8c9950db-abe9-4b99-8e03-3cccbd114140';

async function main() {
  if (!fs.existsSync(presentationDir)) {
    fs.mkdirSync(presentationDir, { recursive: true });
  }

  console.log('1. Seeding fresh demo shop for presentation...');
  const demoUser = await seedDemoShop();
  console.log(`Demo shop ready: ${demoUser.email}`);

  console.log('2. Launching Playwright browser at 390x844 (scale factor 3)...');
  const browser = await chromium.launch({
    headless: true,
    args: ['--host-resolver-rules=MAP gksaxxvxzzpgamnwsczl.supabase.co 172.64.149.246'],
  });

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    colorScheme: 'light',
  });

  const page = await context.newPage();

  // Helper to save screenshot both to docs and to brain artifact directory
  const saveShot = async (filename: string) => {
    const p1 = path.join(presentationDir, filename);
    const p2 = path.join(artifactDir, filename);
    await page.screenshot({ path: p1 });
    if (fs.existsSync(artifactDir)) {
      try {
        fs.copyFileSync(p1, p2);
      } catch {}
    }
    console.log(`Saved screenshot: ${filename}`);
  };

  // Suppress splash screen for speed
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('tallo.splash.session', '1');
    } catch {}
  });

  // Login
  console.log('Logging in as demo user...');
  await page.goto('http://localhost:3000/login');
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', demoUser.email);
  await page.fill('input[type="password"]', demoUser.password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/home', { timeout: 20000 });
  await page.waitForTimeout(1000);

  // SCREENSHOT 1: 01-welcome-guide-step.png (Interactive Tour Step 1 with spotlight & tooltip)
  console.log('Capturing 01-welcome-guide-step.png...');
  await page.evaluate(() => {
    localStorage.removeItem('tallo.tour_seen');
    localStorage.setItem('tallo.tour_step', '1');
  });
  await page.reload();
  await page.waitForSelector('[data-tour-active="true"]');
  await page.waitForTimeout(500);
  await saveShot('01-welcome-guide-step.png');

  // Dismiss tour for clean view of remaining screens
  await page.evaluate(() => {
    localStorage.setItem('tallo.tour_seen', '1');
    localStorage.setItem('tallo.tour_step', '-1');
  });
  await page.reload();
  await page.waitForSelector('[data-tour-active="true"]', { state: 'hidden' });
  await page.waitForTimeout(800);

  // SCREENSHOT 2: 02-home-today.png (Today's revenue, sales count, credit given, checklist)
  console.log('Capturing 02-home-today.png...');
  await saveShot('02-home-today.png');

  // SCREENSHOT 3: 03-sell-grid.png (Sell screen grid with realistic items & prices)
  console.log('Capturing 03-sell-grid.png...');
  await page.goto('http://localhost:3000/sell');
  await page.waitForSelector('[data-item-tile="true"]');
  await page.waitForTimeout(500);
  await saveShot('03-sell-grid.png');

  // SCREENSHOT 4: 04-confirm-voice-or-text-sale.png (AI Confirm review drawer with parsed lines)
  console.log('Capturing 04-confirm-voice-or-text-sale.png...');
  // Tap Type mode and parse a realistic sale to open the confirm drawer
  const typeTab = page.locator('button', { hasText: 'Type' });
  await typeTab.click();
  await page.waitForSelector('#ai-parse-text');
  await page.fill('#ai-parse-text', '2 Indomie 1000 cash');
  const parseBtn = page.locator('button', { hasText: 'Parse' });
  await parseBtn.click();
  await page.waitForSelector('div[role="dialog"]', { timeout: 15000 });
  await page.waitForTimeout(600);
  await saveShot('04-confirm-voice-or-text-sale.png');

  // Discard or close review drawer
  const discardBtn = page.locator('button', { hasText: 'Discard' }).first();
  if (await discardBtn.isVisible()) await discardBtn.click();

  // SCREENSHOT 5: 05-stock-days-left.png (Stock table with days-left bars, low/out badges)
  console.log('Capturing 05-stock-days-left.png...');
  await page.goto('http://localhost:3000/stock');
  await page.waitForSelector('table tbody tr');
  await page.waitForTimeout(600);
  await saveShot('05-stock-days-left.png');

  // SCREENSHOT 6: 06-adjust-stock-modal.png (Centered Adjust Stock modal)
  console.log('Capturing 06-adjust-stock-modal.png...');
  const firstAdjustBtn = page.locator('button', { hasText: 'Adjust' }).first();
  await firstAdjustBtn.click();
  await page.waitForSelector('div[role="dialog"]', { timeout: 10000 });
  await page.waitForTimeout(500);
  await saveShot('06-adjust-stock-modal.png');

  // Close adjust modal
  const closeAdjustBtn = page.locator('button', { hasText: 'Cancel' }).first();
  if (await closeAdjustBtn.isVisible()) await closeAdjustBtn.click();

  // SCREENSHOT 7: 07-debts-who-owes.png (Customer credit list showing balances)
  console.log('Capturing 07-debts-who-owes.png...');
  await page.goto('http://localhost:3000/debts');
  await page.waitForSelector('text=Mama Ngozi');
  await page.waitForTimeout(600);
  await saveShot('07-debts-who-owes.png');

  // SCREENSHOT 8: 08-reports-week.png (Weekly reports overview)
  console.log('Capturing 08-reports-week.png...');
  await page.goto('http://localhost:3000/reports');
  await page.waitForTimeout(1000);
  await saveShot('08-reports-week.png');

  // SCREENSHOT 9: 09-home-dark.png (Home in dark mode)
  console.log('Capturing 09-home-dark.png...');
  await page.goto('http://localhost:3000/home');
  await page.evaluate(() => {
    document.documentElement.classList.add('dark');
    document.documentElement.style.colorScheme = 'dark';
    localStorage.setItem('theme', 'dark');
  });
  await page.waitForTimeout(600);
  await saveShot('09-home-dark.png');

  // Reset dark mode
  await page.evaluate(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = 'light';
    localStorage.setItem('theme', 'light');
  });
  await page.waitForTimeout(400);

  // SCREENSHOT 10: 10-pull-to-refresh.png (Pull-to-refresh indicator)
  console.log('Capturing 10-pull-to-refresh.png...');
  // Simulate touch drag down to reveal pull-to-refresh spinner
  await page.mouse.move(195, 150);
  await page.mouse.down();
  await page.mouse.move(195, 260, { steps: 8 });
  await page.waitForTimeout(300);
  await saveShot('10-pull-to-refresh.png');
  await page.mouse.up();

  // Generate Contact Sheet HTML and capture as contact-sheet.png
  console.log('Generating contact-sheet.png...');
  const contactSheetHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Tallo Presentation Contact Sheet</title>
  <style>
    body {
      margin: 0;
      padding: 32px;
      background: #0B0F19;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #F9FAFB;
    }
    .header {
      text-align: center;
      margin-bottom: 28px;
    }
    .header h1 {
      font-size: 28px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin: 0 0 6px 0;
      color: #FFFFFF;
    }
    .header p {
      font-size: 14px;
      color: #9CA3AF;
      margin: 0;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 16px;
      max-width: 1400px;
      margin: 0 auto;
    }
    .card {
      background: #1F2937;
      border: 1px solid #374151;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .card img {
      width: 100%;
      height: auto;
      display: block;
      border-bottom: 1px solid #374151;
    }
    .card-info {
      padding: 10px 12px;
      text-align: center;
    }
    .card-title {
      font-size: 12px;
      font-weight: 700;
      color: #F3F4F6;
      margin-bottom: 2px;
    }
    .card-subtitle {
      font-size: 10px;
      color: #9CA3AF;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>Tallo • Retail Operating System</h1>
    <p>Ada's Provisions — Live Presentation Capture at 390×844 (Scale 3x)</p>
  </div>
  <div class="grid">
    <div class="card">
      <img src="file://${path.join(presentationDir, '01-welcome-guide-step.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">1. Interactive Tour</div>
        <div class="card-subtitle">Spotlight &amp; tooltips</div>
      </div>
    </div>
    <div class="card">
      <img src="file://${path.join(presentationDir, '02-home-today.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">2. Today's Money</div>
        <div class="card-subtitle">Revenue, sales, credit</div>
      </div>
    </div>
    <div class="card">
      <img src="file://${path.join(presentationDir, '03-sell-grid.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">3. Instant Sell Grid</div>
        <div class="card-subtitle">Tap mode multi-select</div>
      </div>
    </div>
    <div class="card">
      <img src="file://${path.join(presentationDir, '04-confirm-voice-or-text-sale.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">4. AI Review Sheet</div>
        <div class="card-subtitle">Voice/photo parser</div>
      </div>
    </div>
    <div class="card">
      <img src="file://${path.join(presentationDir, '05-stock-days-left.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">5. Stock &amp; Days Left</div>
        <div class="card-subtitle">Burn rate forecast</div>
      </div>
    </div>
    <div class="card">
      <img src="file://${path.join(presentationDir, '06-adjust-stock-modal.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">6. Adjust Stock</div>
        <div class="card-subtitle">Centered audit dialog</div>
      </div>
    </div>
    <div class="card">
      <img src="file://${path.join(presentationDir, '07-debts-who-owes.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">7. Customer Credit</div>
        <div class="card-subtitle">Who owes you ledger</div>
      </div>
    </div>
    <div class="card">
      <img src="file://${path.join(presentationDir, '08-reports-week.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">8. Weekly Profit</div>
        <div class="card-subtitle">Automated business review</div>
      </div>
    </div>
    <div class="card">
      <img src="file://${path.join(presentationDir, '09-home-dark.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">9. Dark Mode</div>
        <div class="card-subtitle">Night market theme</div>
      </div>
    </div>
    <div class="card">
      <img src="file://${path.join(presentationDir, '10-pull-to-refresh.png').replace(/\\/g, '/')}" />
      <div class="card-info">
        <div class="card-title">10. Pull to Refresh</div>
        <div class="card-subtitle">Offline sync indicator</div>
      </div>
    </div>
  </div>
</body>
</html>
`;

  const contactPage = await context.newPage();
  await contactPage.setViewportSize({ width: 1440, height: 900 });
  await contactPage.setContent(contactSheetHtml, { waitUntil: 'load' });
  await contactPage.waitForTimeout(600);

  const contactSheetPath = path.join(presentationDir, 'contact-sheet.png');
  await contactPage.screenshot({ path: contactSheetPath, fullPage: true });
  if (fs.existsSync(artifactDir)) {
    try {
      fs.copyFileSync(contactSheetPath, path.join(artifactDir, 'contact-sheet.png'));
    } catch {}
  }
  console.log('Saved contact-sheet.png');

  // Write README.md
  const readmeContent = `# Presentation Screenshots: Ada's Provisions

High-resolution presentation captures at 390×844 (scale factor 3) showcasing Tallo running with live Nigerian provision store data for "Ada's Provisions".

| # | File | Route | Description & Pitch Deck Caption |
|---|------|-------|-----------------------------------|
| 01 | \`01-welcome-guide-step.png\` | \`/home\` | **Interactive Guided Tour:** Game-like walkthrough with spotlight and tooltip instructions (<= 12 words) that guides first-time owners through real app actions. |
| 02 | \`02-home-today.png\` | \`/home\` | **Today's Money:** Clean dashboard strip displaying today's revenue, transaction count, and credit given, paired with the Getting Started checklist. |
| 03 | \`03-sell-grid.png\` | \`/sell\` | **Instant Sell Grid:** Tap-mode catalog with clear price tags, stock quantities, and out-of-stock badges for lightning-fast counter sales. |
| 04 | \`04-confirm-voice-or-text-sale.png\` | \`/sell\` | **AI Entry Review:** Confirmation sheet reviewing parsed items from voice, handwritten receipt photos, or quick text with price sanity checks. |
| 05 | \`05-stock-days-left.png\` | \`/stock\` | **Stock Forecast & Days Left:** Inventory table calculating burn rate velocity and warning owners before essential items run out. |
| 06 | \`06-adjust-stock-modal.png\` | \`/stock\` | **Centered Stock Adjustment:** Modal dialog centered in viewport with 44px+ touch targets and reason chips for fast inventory counts. |
| 07 | \`07-debts-who-owes.png\` | \`/debts\` | **Who Owes You Ledger:** Customer credit tracker showing outstanding balances (Mama Ngozi, Brother Emeka) and single-tap repayment logging. |
| 08 | \`08-reports-week.png\` | \`/reports\` | **Weekly Profit & Intelligence:** Automated weekly business report with AI executive summary, best sellers, and gross profit breakdown. |
| 09 | \`09-home-dark.png\` | \`/home\` | **Night Market Dark Theme:** OLED-friendly contrast for late-night kiosk selling and reduced eye strain. |
| 10 | \`10-pull-to-refresh.png\` | \`/home\` | **Pull-to-Refresh & Offline Sync:** Native-feeling touch gesture with spinner that syncs offline queues and updates figures. |

## Contact Sheet
![Tallo Presentation Contact Sheet](contact-sheet.png)
`;

  fs.writeFileSync(path.join(presentationDir, 'README.md'), readmeContent);
  console.log('Saved README.md');

  await browser.close();
  console.log('Capture presentation screens completed successfully!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
