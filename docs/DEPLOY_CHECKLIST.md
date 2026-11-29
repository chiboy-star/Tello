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

## 3. Database Migration Order & Execution

### For a Fresh Supabase Project
Run the following SQL files in the Supabase SQL Editor in exact order:
1. `supabase/migrations/20261121000000_init_schema.sql`
   - Creates core tables: `profiles`, `catalog_items`, `items`, `customers`, `entries`, `ai_usage`, `reports`.
   - Enables Row Level Security (RLS) on all tables.
   - Safe to repeat: Yes (`if not exists`).
2. `supabase/migrations/20261121000001_catalog_prices.sql`
   - Adds price columns, RPC `commit_entries`, RPC `adjust_stock`, RPC `set_item_prices`.
   - Safe to repeat: Yes (`if not exists`).
3. `supabase/migrations/20261123000000_stock_rules_and_purchases.sql`
   - Adds `stock_activity` audit view, enforces stock non-negativity rules, voiding RPCs.
   - Safe to repeat: Yes (`create or replace`).
4. `supabase/migrations/20261129000000_retail_units_and_pack_size.sql`
   - Reconciles retail single units (`Chi Exotic`, `Hollandia` -> `'pack'`), adds `pack_size` & `pack_unit` wholesale metadata, adds `profiles.tour_seen_at` and `items.sell_price_source`.
   - Safe to repeat: Yes (`add column if not exists`).
5. `supabase/seed.sql`
   - Populates starter catalog of 75 items across all 5 categories.
   - Safe to repeat: Yes (idempotent ON CONFLICT / truncate on fresh setup).

### For an Existing Supabase Project (Upgrading to Round 8)
Run only the new idempotent migration:
1. `supabase/migrations/20261129000000_retail_units_and_pack_size.sql`
   - Adds `pack_size` and `pack_unit` to `catalog_items`.
   - Updates retail units for Chi Exotic and Hollandia to single `pack`.
   - Adds `tour_seen_at` to `profiles`.
   - Adds `sell_price_source` constraint to `items`.
   - Safe to repeat: Yes (running multiple times produces identical results). Leaves all existing user items untouched.

---

## 4. How to Confirm the CHECK Constraint is in Place
In Supabase SQL Editor, run:
```sql
SELECT
  conname AS constraint_name,
  pg_get_constraintdef(c.oid) AS constraint_definition
FROM pg_constraint c
JOIN pg_namespace n ON n.oid = c.connamespace
WHERE conrelid = 'items'::regclass
  AND conname LIKE '%sell_price_source%';
```
**Expected Output**:
```
constraint_name                 | constraint_definition
--------------------------------+-------------------------------------------------------------
items_sell_price_source_check   | CHECK (sell_price_source = ANY (ARRAY['estimate'::text, 'user'::text]))
```

---

## 5. Rollback Note
If `20261129000000_retail_units_and_pack_size.sql` needs to be rolled back:
```sql
-- Rollback migration
alter table catalog_items drop column if exists pack_size;
alter table catalog_items drop column if exists pack_unit;
alter table profiles drop column if exists tour_seen_at;
alter table items drop constraint if exists items_sell_price_source_check;
alter table items drop column if exists sell_price_source;
-- Note: catalog item units remain valid single retail units
```

---

## 6. Client Bundle Secret Verification Proof
Static bundle security verification command:
```bash
grep -rnw ".next/static" -e "SUPABASE_SERVICE_ROLE_KEY" -e "AIzaSy"
```
**Result**: 0 matches found. No private keys or service tokens exist in client JavaScript bundles.
