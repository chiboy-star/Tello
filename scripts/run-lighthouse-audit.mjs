import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
  process.env.E2E_ALLOW_REMOTE = '1';
  const debuggingPort = 9222;

  // Launch browser with debugging port
  const browser = await chromium.launch({
    headless: false,
    args: [`--remote-debugging-port=${debuggingPort}`],
  });

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
  });

  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('tallo.splash.session', '1');
      localStorage.setItem('tallo.tour_seen', '1');
      localStorage.setItem('tallo.first_sale_dismissed', '1');
    } catch {}
  });

  const page = await context.newPage();

  // Log in
  console.log('Logging in at http://localhost:3000/login...');
  await page.goto('http://localhost:3000/login');
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', 'e2e-tester@tallo.app');
  await page.fill('input[type="password"]', 'password123');
  await page.click('button[type="submit"]');
  await page.waitForURL(/.*home/, { timeout: 20000 });
  console.log('Logged in successfully!');

  const routes = [
    { name: '/home', path: '/home' },
    { name: '/sell', path: '/sell' },
    { name: '/stock', path: '/stock' },
    { name: '/debts (customers)', path: '/debts' },
    { name: '/reports', path: '/reports' },
  ];

  const results = [];

  for (const route of routes) {
    console.log(`Running Lighthouse on ${route.name}...`);
    // Navigate page first
    await page.goto(`http://localhost:3000${route.path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    const runnerResult = await lighthouse(`http://localhost:3000${route.path}`, {
      port: debuggingPort,
      output: 'json',
      onlyCategories: ['performance', 'accessibility', 'best-practices'],
      logLevel: 'error',
    });

    const categories = runnerResult.lhr.categories;
    const scores = {
      route: route.name,
      performance: Math.round((categories.performance?.score || 0) * 100),
      accessibility: Math.round((categories.accessibility?.score || 0) * 100),
      bestPractices: Math.round((categories['best-practices']?.score || 0) * 100),
    };

    // Check color-contrast audit
    const contrastAudit = runnerResult.lhr.audits['color-contrast'];
    scores.contrastScore = contrastAudit?.score;
    scores.contrastItems = contrastAudit?.details?.items?.length || 0;

    results.push(scores);
    console.log(`Scores for ${route.name}: Perf ${scores.performance}, A11y ${scores.accessibility}, BP ${scores.bestPractices}, Contrast failures: ${scores.contrastItems}`);
  }

  await browser.close();

  console.log('\n--- Final Lighthouse Summary ---');
  console.table(results);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
