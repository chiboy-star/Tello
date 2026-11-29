import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { CATALOG_ITEMS } from '../lib/catalog/catalog.data';

async function run() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: rows, error } = await supabase
    .from('catalog_items')
    .select('name, category, unit');

  if (error || !rows) {
    console.error('Error fetching live catalog:', error);
    process.exit(1);
  }

  const liveCounts: Record<string, number> = {};
  for (const r of rows) {
    liveCounts[r.category] = (liveCounts[r.category] || 0) + 1;
  }

  console.log('--- Live DB catalog_items Summary ---');
  console.log('Category Counts:', liveCounts);
  console.log('Total live rows:', rows.length);

  const liveNames = new Set(rows.map((r) => r.name));
  const tsNames = new Set(CATALOG_ITEMS.map((c) => c.name));

  const inTsMissingLive = CATALOG_ITEMS.filter((c) => !liveNames.has(c.name));
  console.log(`\nItems in TS/seed but missing from live DB (${inTsMissingLive.length} items):`);
  console.table(inTsMissingLive.map((c) => ({ name: c.name, category: c.category, unit: c.unit })));

  const inLiveMissingTs = rows.filter((r) => !tsNames.has(r.name));
  console.log(`\nItems in live DB but missing from TS/seed (${inLiveMissingTs.length} items):`);
  console.table(inLiveMissingTs);

  const breadRows = rows.filter(r => r.name.toLowerCase().includes('bread'));
  console.log('\nLive Bread rows:', breadRows);
  const tomatoRows = rows.filter(r => r.name.toLowerCase().includes('tomato'));
  console.log('Live Tomato rows:', tomatoRows);
}

run();
