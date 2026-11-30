# Tallo Production Deployment Checklist

## 1. Environment Variables (Vercel)
Only variable names are documented below (never paste real secret values).

| Variable Name | Scope | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Client + Server) | Supabase project API HTTPS URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Client + Server) | Supabase anon key with Row Level Security |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-Only (Private) | Supabase service role key for admin tasks & restock |
| `GEMINI_API_KEY` | Server-Only (Private) | Google AI Studio API key for multimodal parsing |
| `GEMINI_MODEL` | Server-Only (Private) | Primary Gemini model ID (e.g. `gemini-3.5-flash-lite`) |
| `GEMINI_FALLBACK_MODEL` | Server-Only (Private) | Fallback model ID (e.g. `gemini-3.6-flash`) |
| `AI_PROVIDER` | Server-Only (Private) | Provider selector (`gemini` in production) |
| `AI_DAILY_LIMIT_PER_USER` | Server-Only (Private) | Maximum daily AI calls per shop (e.g. `50`) |
| `NEXT_PUBLIC_APP_URL` | Public (Client + Server) | Production application canonical URL |

> [!WARNING]
> Ensure `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` NEVER have the `NEXT_PUBLIC_` prefix.

---

## 2. Supabase Configuration

### Authentication Redirect URLs
In Supabase Dashboard > Authentication > URL Configuration:
- **Site URL**: `https://<your-production-domain>.vercel.app`
- **Redirect URLs**:
  - `https://<your-production-domain>.vercel.app/**`
  - `https://<your-production-domain>.vercel.app/home`
  - `https://<your-production-domain>.vercel.app/onboarding`
  - `https://<your-production-domain>.vercel.app/login`

### SMTP / Email Settings
In Supabase Dashboard > Authentication > Email Settings:
- For low-friction signup in production, configure custom SMTP (e.g. Resend, SendGrid, Amazon SES) or disable "Confirm email" if immediate onboarding is required for market vendors.

---

## 3. Database Migration Order & Accurate File Descriptions

### Accurate Description of SQL Files
1. `supabase/migrations/20261121000000_init_schema.sql`
   - Creates the 8 core application tables: `profiles`, `catalog_items`, `items`, `customers`, `entries`, `ai_usage`, `weekly_reports`, `channel_links`.
   - Enables Row Level Security (RLS) on all 8 tables and sets up user isolation policies.
   - Installs trigger `on_auth_user_created` and 8 core RPC functions: `handle_new_user`, `commit_entries`, `void_entry`, `unvoid_entry`, `void_batch`, `unvoid_batch`, `adjust_stock`, `increment_ai_usage`.
2. `supabase/migrations/20261121000001_catalog_prices.sql`
   - Adds benchmark reference price columns to `catalog_items` (`ref_price_minor`, `ref_price_low_minor`, `ref_price_high_minor`, `cost_price_minor`, `ref_price_source`, `ref_price_confidence`).
   - Adds price columns to `items` (`cost_price_minor`, `ref_price_confidence`, `sell_price_source`).
   - Installs atomic price management RPCs: `set_item_prices` and `confirm_estimated_prices`.
3. `supabase/migrations/20261123000000_stock_rules_and_purchases.sql`
   - Creates `stock_activity` audit table and `purchases` table with full RLS.
   - Extends `entries` table (`reason`, `before_qty`, `after_qty`) and allows `'adjustment'` type.
   - Adds `reorder_point` to `items`.
   - Heals pre-existing negative stock in `items` to 0 and logs healing records to `stock_activity` and `entries`.
   - Attaches `items_current_qty_non_negative` CHECK constraint to `items`.
   - Replaces `commit_entries` and `adjust_stock` RPCs with non-negative stock enforcement and audit logging.
4. `supabase/migrations/20261129000000_retail_units_and_pack_size.sql`
   - Adds packaging metadata columns `pack_size` (integer) and `pack_unit` (text) to `catalog_items`.
   - Reconciles retail single units: updates `Chi Exotic Juice 1L` and `Hollandia Yoghurt 1L` to `unit = 'pack'`, `pack_size = 10`, `pack_unit = 'carton'`, and updates wholesale pack metadata for drinks, noodles, and dairy.
   - Inserts 8 missing baseline everyday staples (`Eggs`, `Yam`, `Plantain`, `Onions`, `Tomatoes`, `Fresh Pepper`, `Biro (Ballpoint Pen)`, `Recharge Card`) into `catalog_items` if absent.
   - Adds `tour_seen_at` (timestamptz) and `default_profit_margin_percent` (integer default 20) to `profiles`.
   - Adds `sell_price_source` check constraint to `items`.
5. `supabase/migrations/20261130000000_tour_step.sql`
   - Adds `tour_step` (integer default 0) to `profiles` for interactive guided tour progress tracking.
6. `supabase/seed.sql`
   - Truncates `catalog_items` and populates 83 standard consumer retail catalog items across 5 categories (`everyday`, `food`, `drinks`, `household`, `personal_care`) with packaging metadata, single retail units, and aliases.

### Execution Order for a FRESH Supabase Project
Run the files in the Supabase SQL Editor in exact sequence:
1. `supabase/migrations/20261121000000_init_schema.sql`
2. `supabase/migrations/20261121000001_catalog_prices.sql`
3. `supabase/migrations/20261123000000_stock_rules_and_purchases.sql`
4. `supabase/migrations/20261129000000_retail_units_and_pack_size.sql`
5. `supabase/migrations/20261130000000_tour_step.sql`
6. `supabase/seed.sql`

### Execution Order for an EXISTING Supabase Project
If the existing database has already run `init_schema` and `catalog_prices`, execute:
1. `supabase/migrations/20261123000000_stock_rules_and_purchases.sql`
   - Creates `stock_activity` and `purchases` tables.
   - Automatically heals any existing negative stock items up to 0 with full audit logging.
   - Applies the `items_current_qty_non_negative` check constraint.
2. `supabase/migrations/20261129000000_retail_units_and_pack_size.sql`
   - Adds `pack_size`, `pack_unit` to `catalog_items`.
   - Inserts missing staples (`Eggs`, `Yam`, `Plantain`, `Onions`, `Tomatoes`, `Fresh Pepper`, `Biro (Ballpoint Pen)`, `Recharge Card`).
   - Adds `tour_seen_at` and `default_profit_margin_percent` to `profiles`.
   - Adds `sell_price_source` check constraint to `items`.
3. `supabase/migrations/20261130000000_tour_step.sql`
   - Adds `tour_step` to `profiles`.

---

## 4. Verification Queries for Existing Database Upgrade

Run these queries in Supabase SQL Editor after applying the upgrade migrations:

### Query 1: Verify `stock_activity` audit table exists with all columns
```sql
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'stock_activity'
ORDER BY ordinal_position;
```
**Expected Output:**
```
column_name | data_type
------------+-----------------------------
id          | uuid
user_id     | uuid
item_id     | uuid
action      | text
reason      | text
before_qty  | numeric
after_qty   | numeric
delta       | numeric
note        | text
batch_id    | uuid
created_at  | timestamp with time zone
```

### Query 2: Verify non-negative stock constraint exists
```sql
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conname = 'items_current_qty_non_negative';
```
**Expected Output:**
```
conname                        | pg_get_constraintdef
-------------------------------+--------------------------------------
items_current_qty_non_negative | CHECK ((current_qty >= (0)::numeric))
```

### Query 3: Verify single retail units & wholesale packaging
```sql
SELECT name, unit, pack_size, pack_unit
FROM catalog_items
WHERE name IN ('Chi Exotic Juice 1L', 'Hollandia Yoghurt 1L', 'Eggs')
ORDER BY name;
```
**Expected Output:**
```
name                   | unit  | pack_size | pack_unit
-----------------------+-------+-----------+-----------
Chi Exotic Juice 1L    | pack  |        10 | carton
Eggs                   | piece |        30 | crate
Hollandia Yoghurt 1L   | pack  |        10 | carton
```

---

## 5. Supabase Project Architecture & Separation Guide

### Current Project Status
- Current Supabase project ID in `.env.local`: `gksaxxvxzzpgamnwsczl`
- Live Account Audit (as verified in Round 8d):
  - **Total accounts**: 388
  - **Automated test accounts**: 384 (364 with `@example.com`, 15 with `@tallo.app`, 5 with `@test.tallo`)
  - **Human / Non-test accounts**: 4 (3 with `@gmail.com`, 1 with `@pau.edu.ng`)
  - **Verified human shop**: Owner `Madueke Chinemerem`, Shop `Random`, containing item `Coaster Biscuit` at `-2` current_qty.
- Live Database Catalog State:
  - The live remote database currently has 75 catalog items (15 per category: `everyday`, `food`, `drinks`, `household`, `personal_care`) from the baseline migrations.
  - Migration 4 (`20261129000000_retail_units_and_pack_size.sql`) and `seed.sql` have not yet been executed on the live remote DB, so `Eggs`, `Yam`, `Plantain`, `Onions`, `Tomatoes`, `Fresh Pepper`, `Biro`, `Recharge Card` are pending deployment. Executing migration 4 on the live DB will bring the catalog to 83 items with single consumer retail units and packaging metadata.

### Clarification Question
> **Is `gksaxxvxzzpgamnwsczl` the project your Vercel deployment uses?**

### How to Split Production and E2E Testing into Two Projects
To prevent automated E2E tests from polluting production data or running on the same database as real human shops, configure two separate free-tier Supabase projects:

1. **Production Project** (`gksaxxvxzzpgamnwsczl`):
   - Reserved strictly for Vercel production deployment and real shop owners.
   - Configure in Vercel Dashboard > Project Settings > Environment Variables:
     - `NEXT_PUBLIC_SUPABASE_URL=https://gksaxxvxzzpgamnwsczl.supabase.co`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<prod-anon-key>`
     - `SUPABASE_SERVICE_ROLE_KEY=<prod-service-role-key>`

2. **Dedicated E2E Testing Project** (e.g. `tallo-e2e-test`):
   - Create a second free Supabase project in the Supabase Dashboard.
   - Run the 5 fresh-project migration files in section 3 above.
   - Configure only in local developer environment `.env.local` or `.env.test`:
     - `NEXT_PUBLIC_SUPABASE_URL=https://<test-project-ref>.supabase.co`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<test-anon-key>`
     - `SUPABASE_SERVICE_ROLE_KEY=<test-service-role-key>`
   - Automated tests run safely against this isolated database without risking human user data.
