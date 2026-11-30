import { chromium } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

async function generateReceipts() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 600, height: 700 } });

  // Receipt 1: Printed Cashier Slip
  const html1 = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { background: #e2e8f0; margin: 0; padding: 20px; display: flex; justify-content: center; align-items: center; }
    .receipt {
      font-family: 'Courier New', Courier, monospace;
      width: 320px;
      padding: 24px 20px;
      background: #ffffff;
      border: 1px dashed #718096;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
      color: #1a202c;
    }
    .header { text-align: center; font-weight: bold; font-size: 15px; margin-bottom: 4px; }
    .sub { text-align: center; font-size: 11px; margin-bottom: 12px; color: #4a5568; line-height: 1.4; }
    .divider { border-top: 1px dashed #718096; margin: 8px 0; }
    .row { display: flex; justify-content: space-between; font-size: 13px; margin: 6px 0; }
    .total-row { display: flex; justify-content: space-between; font-weight: bold; font-size: 15px; margin: 10px 0 6px 0; }
    .footer { text-align: center; font-size: 11px; margin-top: 14px; color: #718096; }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">CHINEDU PROVISIONS STORE</div>
    <div class="sub">14 Market Road, Oyingbo, Lagos<br>Tel: 0803-123-4567<br>28/11/2026 14:15</div>
    <div class="divider"></div>
    <div class="row"><span>2x Indomie</span><span>₦500</span></div>
    <div class="row"><span>1x Peak Milk</span><span>₦850</span></div>
    <div class="row"><span>1x Bread</span><span>₦1,200</span></div>
    <div class="divider"></div>
    <div class="total-row"><span>TOTAL</span><span>₦2,550</span></div>
    <div class="divider"></div>
    <div class="row" style="font-size: 11px; color: #4a5568;"><span>Payment:</span><span>Transfer (Mama Ngozi)</span></div>
    <div class="footer">Thank you for your patronage!</div>
  </div>
</body>
</html>`;

  await page.setContent(html1);
  const out1 = path.join(process.cwd(), 'scripts', 'sample-receipt-1.jpg');
  await page.locator('.receipt').screenshot({ path: out1, type: 'jpeg', quality: 90 });
  console.log(`Generated ${out1} (${fs.statSync(out1).size} bytes)`);

  // Receipt 2: Handwritten Sales Docket (Caveat font, lined ledger paper)
  const html2 = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&display=swap" rel="stylesheet">
  <style>
    body { background: #cbd5e1; margin: 0; padding: 20px; display: flex; justify-content: center; align-items: center; }
    .docket {
      width: 360px;
      padding: 28px 24px 20px 28px;
      background: #fefce8;
      background-image: repeating-linear-gradient(#fefce8, #fefce8 31px, #93c5fd 32px, #93c5fd 33px);
      border-left: 3px solid #f87171;
      box-shadow: 2px 4px 10px rgba(0,0,0,0.18);
      font-family: 'Caveat', cursive, sans-serif;
      color: #1e3a8a;
      font-size: 26px;
      line-height: 33px;
      transform: rotate(-0.5deg);
    }
    .title { text-align: center; font-size: 30px; font-weight: 700; text-decoration: underline; margin-bottom: 8px; color: #0f172a; }
    .item-line { margin: 2px 0; }
    .total-line {
      border-top: 2px solid #1e3a8a;
      margin-top: 10px;
      padding-top: 4px;
      font-size: 28px;
      font-weight: 700;
      display: flex;
      justify-content: space-between;
    }
    .meta { font-size: 22px; color: #334155; margin-top: 6px; }
  </style>
</head>
<body>
  <div class="docket">
    <div class="title">Nov 28 Sales Docket</div>
    <div class="item-line">3 Eva Water 200</div>
    <div class="item-line">2 Cabin Biscuit 150</div>
    <div class="item-line">1 Golden Penny Sugar 800</div>
    <div class="total-line"><span>Total</span><span>₦1,700</span></div>
    <div class="meta">Paid: Cash</div>
  </div>
</body>
</html>`;

  await page.setContent(html2);
  // Wait for Google Font to load
  await page.waitForTimeout(1500);
  const out2 = path.join(process.cwd(), 'scripts', 'sample-receipt-2.jpg');
  await page.locator('.docket').screenshot({ path: out2, type: 'jpeg', quality: 90 });
  console.log(`Generated ${out2} (${fs.statSync(out2).size} bytes)`);

  // Receipt 3: Retail Sales Voucher (Table layout with "each" on one line and NO price on another)
  const html3 = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { background: #e2e8f0; margin: 0; padding: 20px; display: flex; justify-content: center; align-items: center; }
    .voucher {
      font-family: Arial, Helvetica, sans-serif;
      width: 360px;
      padding: 20px;
      background: #ffffff;
      border: 2px solid #334155;
      border-radius: 4px;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
      color: #0f172a;
    }
    .header { text-align: center; font-weight: bold; font-size: 16px; margin-bottom: 2px; }
    .sub { text-align: center; font-size: 11px; margin-bottom: 12px; color: #64748b; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    th { border-bottom: 2px solid #0f172a; text-align: left; padding: 4px 2px; font-size: 11px; }
    td { padding: 6px 2px; border-bottom: 1px solid #e2e8f0; }
    .text-right { text-align: right; }
    .total-row td { border-top: 2px solid #0f172a; border-bottom: none; font-weight: bold; font-size: 14px; padding-top: 8px; }
    .footer { font-size: 11px; color: #64748b; margin-top: 12px; }
  </style>
</head>
<body>
  <div class="voucher">
    <div class="header">STANDARD ENTERPRISES</div>
    <div class="sub">Retail Sales Receipt · Invoice #1042<br>Date: 29 Nov 2026</div>
    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Qty</th>
          <th>Rate</th>
          <th class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Peak Milk Sachet</td>
          <td>3</td>
          <td>₦350 each</td>
          <td class="text-right">₦1,050</td>
        </tr>
        <tr>
          <td>Biro (Ballpoint Pen)</td>
          <td>2</td>
          <td>—</td>
          <td class="text-right">—</td>
        </tr>
        <tr>
          <td>St. Louis Sugar</td>
          <td>1</td>
          <td>₦800</td>
          <td class="text-right">₦800</td>
        </tr>
        <tr class="total-row">
          <td colspan="3">TOTAL</td>
          <td class="text-right">₦1,850</td>
        </tr>
      </tbody>
    </table>
    <div class="footer">
      <div>Payment Mode: Cash</div>
      <div style="margin-top: 4px;">* Note: Biro price pending confirmation</div>
    </div>
  </div>
</body>
</html>`;

  await page.setContent(html3);
  await page.waitForTimeout(500);
  const out3 = path.join(process.cwd(), 'scripts', 'sample-receipt-3.jpg');
  await page.locator('.voucher').screenshot({ path: out3, type: 'jpeg', quality: 90 });
  console.log(`Generated ${out3} (${fs.statSync(out3).size} bytes)`);

  await browser.close();
}

generateReceipts().catch(console.error);
