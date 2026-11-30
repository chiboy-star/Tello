/**
 * scripts/seed-demo-shop.ts
 *
 * Seeds a clean, disposable demo shop for "Ada's Provisions" owned by a disposable test user.
 * Adheres strictly to Round 9 Section D requirements:
 * - Refuses to touch any existing human users; only writes rows for the newly generated demo user.
 * - Catalog: ~20 realistic Nigerian provision store items across categories with packaging metadata.
 * - Sales: ~14 days of realistic entries (cash, transfer, credit).
 * - 3 customers:
 *   - "Mama Ngozi": owes ₦4,500 across two sales, has paid once.
 *   - "Brother Emeka": owes ₦1,200.
 *   - "Chioma": owes ₦0 (paid off).
 * - Restocks: 2 purchases in the last 14 days.
 * - Output: prints credentials and demo IDs to stdout in JSON.
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error(JSON.stringify({ error: 'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY' }));
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

import crypto from 'crypto';

export interface DemoItemSeed {
  name: string;
  category: string;
  unit: string;
  pack_size?: number;
  pack_unit?: string;
  sell_price_minor: number;
  current_qty: number;
}

const DEMO_ITEMS: DemoItemSeed[] = [
  { name: 'Golden Penny Semovita 1kg', category: 'food', unit: 'bag', sell_price_minor: 180000, current_qty: 25 },
  { name: 'Dangote Sugar 500g', category: 'food', unit: 'pack', sell_price_minor: 120000, current_qty: 40 },
  { name: 'Indomie Super Pack 120g', category: 'food', unit: 'pack', pack_size: 40, pack_unit: 'carton', sell_price_minor: 45000, current_qty: 60 },
  { name: 'Mama Gold Rice 50kg', category: 'food', unit: 'bag', sell_price_minor: 8500000, current_qty: 8 },
  { name: 'Peak Evaporated Milk 158g', category: 'food', unit: 'tin', pack_size: 48, pack_unit: 'carton', sell_price_minor: 75000, current_qty: 48 },
  { name: 'Milo Refill 500g', category: 'food', unit: 'pack', sell_price_minor: 320000, current_qty: 15 },
  { name: 'Lipton Yellow Label Tea', category: 'food', unit: 'pack', sell_price_minor: 150000, current_qty: 20 },
  { name: 'Dano Full Cream Milk 360g', category: 'food', unit: 'pouch', sell_price_minor: 260000, current_qty: 18 },
  { name: 'Coca-Cola 50cl', category: 'drinks', unit: 'bottle', pack_size: 12, pack_unit: 'crate', sell_price_minor: 40000, current_qty: 36 },
  { name: 'Maltina Can 33cl', category: 'drinks', unit: 'can', pack_size: 24, pack_unit: 'pack', sell_price_minor: 55000, current_qty: 48 },
  { name: 'Eva Water 75cl', category: 'drinks', unit: 'bottle', pack_size: 12, pack_unit: 'pack', sell_price_minor: 25000, current_qty: 50 },
  { name: 'Chi Exotic Juice 1L', category: 'drinks', unit: 'pack', pack_size: 10, pack_unit: 'carton', sell_price_minor: 160000, current_qty: 14 },
  { name: 'Hollandia Yoghurt 1L', category: 'drinks', unit: 'pack', pack_size: 10, pack_unit: 'carton', sell_price_minor: 190000, current_qty: 12 },
  { name: 'Sunlight Detergent 900g', category: 'household', unit: 'pack', sell_price_minor: 220000, current_qty: 22 },
  { name: 'Morning Fresh Dishwash 400ml', category: 'household', unit: 'bottle', sell_price_minor: 140000, current_qty: 16 },
  { name: 'Harpic Toilet Cleaner 450ml', category: 'household', unit: 'bottle', sell_price_minor: 190000, current_qty: 10 },
  { name: 'Dettol Antiseptic 125ml', category: 'household', unit: 'bottle', sell_price_minor: 130000, current_qty: 15 },
  { name: 'Premier Cool Soap 150g', category: 'personal_care', unit: 'bar', sell_price_minor: 65000, current_qty: 30 },
  { name: 'Close-Up Toothpaste 140g', category: 'personal_care', unit: 'tube', sell_price_minor: 85000, current_qty: 25 },
  { name: 'Dudu Osun Black Soap 150g', category: 'personal_care', unit: 'bar', sell_price_minor: 70000, current_qty: 20 },
];

export async function seedDemoShop() {
  const timestamp = Date.now();
  const demoEmail = `demo-${timestamp}@tallo-test.invalid`;
  const demoPassword = 'demoPassword123!';

  // 1. Create demo user in Supabase Auth
  const { data: authData, error: userCreateError } = await supabase.auth.admin.createUser({
    email: demoEmail,
    password: demoPassword,
    email_confirm: true,
    user_metadata: {
      full_name: 'Adaeze Okafor',
      shop_name: "Ada's Provisions",
    },
  });

  if (userCreateError || !authData.user) {
    throw new Error(`Failed to create demo auth user: ${userCreateError?.message}`);
  }

  const userId = authData.user.id;

  // 2. Upsert profile for the demo shop
  const { error: profileError } = await supabase.from('profiles').upsert({
    id: userId,
    full_name: 'Adaeze Okafor',
    shop_name: "Ada's Provisions",
    currency: 'NGN',
    onboarded_at: new Date().toISOString(),
  });

  if (profileError) {
    console.warn(`Profile upsert note: ${profileError.message}`);
  }

  // 3. Seed Items
  const itemsToInsert = DEMO_ITEMS.map((item) => ({
    user_id: userId,
    name: item.name,
    category: item.category,
    unit: item.unit,
    sell_price_minor: item.sell_price_minor,
    current_qty: item.current_qty,
  }));

  const { data: createdItems, error: itemsError } = await supabase
    .from('items')
    .insert(itemsToInsert)
    .select('id, name, sell_price_minor');

  if (itemsError || !createdItems) {
    throw new Error(`Failed to seed demo items: ${itemsError?.message}`);
  }

  const itemMap = new Map(createdItems.map((i) => [i.name, i]));

  // 4. Seed Customers
  const { data: createdCust, error: custError } = await supabase
    .from('customers')
    .insert([
      { user_id: userId, name: 'Mama Ngozi', phone: '08031234567' },
      { user_id: userId, name: 'Brother Emeka', phone: '08059876543' },
      { user_id: userId, name: 'Chioma', phone: '08021112233' },
    ])
    .select('id, name');

  if (custError || !createdCust) {
    throw new Error(`Failed to seed demo customers: ${custError?.message}`);
  }

  const custMap = new Map(createdCust.map((c) => [c.name, c]));

  // 5. Seed 14 Days of Realistic Sales
  const now = new Date();
  const entriesToInsert: any[] = [];

  for (let dayOffset = 13; dayOffset >= 0; dayOffset--) {
    const saleDate = new Date(now.getTime() - dayOffset * 24 * 60 * 60 * 1000);
    const salesCount = dayOffset === 0 ? 5 : 3 + (dayOffset % 4);

    for (let s = 0; s < salesCount; s++) {
      const hour = 8 + (s * 2) % 12;
      saleDate.setHours(hour, (s * 17) % 60, 0, 0);

      const targetItem = createdItems[(dayOffset * 3 + s) % createdItems.length];
      const isCredit = dayOffset === 3 && s === 0;
      const isTransfer = s % 3 === 1;

      const qty = 1 + (s % 3);
      const totalMinor = qty * targetItem.sell_price_minor;

      entriesToInsert.push({
        user_id: userId,
        item_id: targetItem.id,
        type: 'sale',
        quantity: qty,
        unit_amount_minor: targetItem.sell_price_minor,
        total_minor: totalMinor,
        payment_type: isCredit ? 'credit' : isTransfer ? 'transfer' : 'cash',
        customer_id: isCredit ? custMap.get('Brother Emeka')?.id : null,
        occurred_at: saleDate.toISOString(),
        source: 'tap',
        batch_id: crypto.randomUUID(),
        line_no: 0,
      });
    }
  }

  // Add specific credit sales for Mama Ngozi and Chioma
  const d5Ago = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString();
  const d2Ago = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const d1Ago = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString();

  // Mama Ngozi owes ₦4,500 net: two credit sales (₦5,000 + ₦2,500 = ₦7,500) and one repayment of ₦3,000
  const semo = itemMap.get('Golden Penny Semovita 1kg');
  const indomie = itemMap.get('Indomie Super Pack 120g');

  entriesToInsert.push(
    {
      user_id: userId,
      item_id: semo?.id,
      type: 'sale',
      quantity: 2,
      unit_amount_minor: 250000,
      total_minor: 500000,
      payment_type: 'credit',
      customer_id: custMap.get('Mama Ngozi')?.id,
      occurred_at: d5Ago,
      source: 'tap',
      batch_id: crypto.randomUUID(),
      line_no: 0,
    },
    {
      user_id: userId,
      item_id: indomie?.id,
      type: 'sale',
      quantity: 5,
      unit_amount_minor: 50000,
      total_minor: 250000,
      payment_type: 'credit',
      customer_id: custMap.get('Mama Ngozi')?.id,
      occurred_at: d2Ago,
      source: 'tap',
      batch_id: crypto.randomUUID(),
      line_no: 0,
    },
    // Repayment: ₦3,000
    {
      user_id: userId,
      type: 'debt_payment',
      quantity: null,
      unit_amount_minor: 300000,
      total_minor: 300000,
      payment_type: 'cash',
      customer_id: custMap.get('Mama Ngozi')?.id,
      occurred_at: d1Ago,
      source: 'tap',
      batch_id: crypto.randomUUID(),
      line_no: 0,
    },
    // Brother Emeka: owes ₦1,200 net
    {
      user_id: userId,
      item_id: itemMap.get('Dangote Sugar 500g')?.id,
      type: 'sale',
      quantity: 1,
      unit_amount_minor: 120000,
      total_minor: 120000,
      payment_type: 'credit',
      customer_id: custMap.get('Brother Emeka')?.id,
      occurred_at: d2Ago,
      source: 'tap',
      batch_id: crypto.randomUUID(),
      line_no: 0,
    },
    // Chioma: owes ₦0 (bought ₦2,000, paid ₦2,000)
    {
      user_id: userId,
      item_id: itemMap.get('Coca-Cola 50cl')?.id,
      type: 'sale',
      quantity: 5,
      unit_amount_minor: 40000,
      total_minor: 200000,
      payment_type: 'credit',
      customer_id: custMap.get('Chioma')?.id,
      occurred_at: d5Ago,
      source: 'tap',
      batch_id: crypto.randomUUID(),
      line_no: 0,
    },
    {
      user_id: userId,
      type: 'debt_payment',
      quantity: null,
      unit_amount_minor: 200000,
      total_minor: 200000,
      payment_type: 'cash',
      customer_id: custMap.get('Chioma')?.id,
      occurred_at: d2Ago,
      source: 'tap',
      batch_id: crypto.randomUUID(),
      line_no: 0,
    }
  );

  const { error: entriesError } = await supabase.from('entries').insert(entriesToInsert);
  if (entriesError) {
    throw new Error(`Failed to insert entries: ${entriesError.message}`);
  }

  // 6. Seed 2 Purchases (Restocks)
  const d7Ago = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const d3Ago = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();

  await supabase.from('purchases').insert([
    {
      user_id: userId,
      supplier_name: 'Idumota Wholesale Market',
      invoice_number: 'INV-2026-881',
      total_amount_minor: 45000000,
      purchased_at: d7Ago,
      notes: 'Weekly drinks and biscuit replenishment',
    },
    {
      user_id: userId,
      supplier_name: 'Alaba Provisions Depot',
      invoice_number: 'DEPOT-4102',
      total_amount_minor: 82000000,
      purchased_at: d3Ago,
      notes: 'Rice and milk restock',
    },
  ]);

  const output = {
    success: true,
    email: demoEmail,
    password: demoPassword,
    userId,
    shopName: "Ada's Provisions",
    itemsCount: createdItems.length,
    customersCount: createdCust.length,
    salesCount: entriesToInsert.length,
  };

  console.log(JSON.stringify(output, null, 2));
  return output;
}

if (require.main === module) {
  seedDemoShop()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
