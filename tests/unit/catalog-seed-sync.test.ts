import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CATALOG_ITEMS } from '@/lib/catalog/catalog.data';

describe('Catalog and Seed SQL Synchronization', () => {
  it('ensures TypeScript catalog and supabase/seed.sql agree on count, name, category, and unit', () => {
    const seedPath = path.join(process.cwd(), 'supabase', 'seed.sql');
    const seedContent = fs.readFileSync(seedPath, 'utf8');

    // Extract the insert block
    const insertMatch = /insert into catalog_items\s*\([^)]+\)\s*values\s*([\s\S]+?);/i.exec(seedContent);
    expect(insertMatch, 'supabase/seed.sql must contain an insert into catalog_items statement').toBeTruthy();

    const valuesBlock = insertMatch![1];
    // Match each tuple: ('category', 'name', 'unit', ...)
    // Regex matches: ( 'category' , 'name' , 'unit' ... )
    const rowRegex = /\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'/g;
    const seedRows: Array<{ category: string; name: string; unit: string }> = [];

    let match: RegExpExecArray | null;
    while ((match = rowRegex.exec(valuesBlock)) !== null) {
      seedRows.push({
        category: match[1],
        name: match[2].replace(/''/g, "'"),
        unit: match[3].replace(/''/g, "'"),
      });
    }

    expect(seedRows.length).toBeGreaterThan(0);
    expect(seedRows.length).toBe(CATALOG_ITEMS.length);

    // 1. Verify every item in CATALOG_ITEMS is in seed.sql with matching category and unit
    for (const tsItem of CATALOG_ITEMS) {
      const matchInSeed = seedRows.find((r) => r.name === tsItem.name);
      expect(matchInSeed, `Item "${tsItem.name}" in catalog.data.ts was not found in supabase/seed.sql`).toBeDefined();
      expect(
        matchInSeed!.category,
        `Category mismatch for "${tsItem.name}": catalog.data.ts has "${tsItem.category}", seed.sql has "${matchInSeed!.category}"`
      ).toBe(tsItem.category);
      expect(
        matchInSeed!.unit,
        `Unit mismatch for "${tsItem.name}": catalog.data.ts has "${tsItem.unit}", seed.sql has "${matchInSeed!.unit}"`
      ).toBe(tsItem.unit);
    }

    // 2. Verify every item in seed.sql is in CATALOG_ITEMS
    for (const seedItem of seedRows) {
      const matchInTs = CATALOG_ITEMS.find((i) => i.name === seedItem.name);
      expect(matchInTs, `Item "${seedItem.name}" in seed.sql was not found in catalog.data.ts`).toBeDefined();
    }
  });

  it('ensures Chi Exotic and Hollandia have retail unit pack, pack_size 10, and pack_unit carton in seed.sql', () => {
    const seedPath = path.join(process.cwd(), 'supabase', 'seed.sql');
    const seedContent = fs.readFileSync(seedPath, 'utf8');

    expect(seedContent).toMatch(/'Chi Exotic Juice 1L',\s*'pack',\s*10,\s*'carton'/);
    expect(seedContent).toMatch(/'Hollandia Yoghurt 1L',\s*'pack',\s*10,\s*'carton'/);
  });

  it('ensures Eggs has retail unit piece, pack_size 30, and pack_unit crate in seed.sql and catalog.data.ts', () => {
    const eggs = CATALOG_ITEMS.find((i) => i.name === 'Eggs');
    expect(eggs).toBeDefined();
    expect(eggs?.category).toBe('food');
    expect(eggs?.unit).toBe('piece');
    expect(eggs?.packSize).toBe(30);
    expect(eggs?.packUnit).toBe('crate');
    expect(eggs?.refPrice).toBeNull();

    const seedPath = path.join(process.cwd(), 'supabase', 'seed.sql');
    const seedContent = fs.readFileSync(seedPath, 'utf8');
    expect(seedContent).toMatch(/'food',\s*'Eggs',\s*'piece',\s*30,\s*'crate'/);
  });
});
