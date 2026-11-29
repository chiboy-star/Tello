-- ==============================================================================
-- File: supabase/backfill_item_prices.sql
-- 
-- PURPOSE:
-- Safely audits and cleans up legacy ₦100 (10,000 minor units) placeholder prices
-- without touching authentic merchant prices.
--
-- DISTINCT VALUES OF `sell_price_source` IN SCHEMA:
-- 1. 'user': Price explicitly typed, saved, or confirmed by the merchant.
--    NEVER touched or overwritten by backfills.
-- 2. 'estimate': Price pre-populated from catalog reference benchmarks,
--    flagged for review in UI ("Review your prices" banner & "est." badge).
-- 3. NULL: Legacy item created before the sell_price_source column was added.
--    May be a price typed by the owner before column existed, so NEVER blindly blanked.
--
-- EXECUTION MODE:
-- Part 1 (DRY RUN) executes by default.
-- Part 2 (APPLY UPDATE) is commented out and must be run intentionally.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- PART 1: DRY RUN (DEFAULT - READ ONLY)
-- Shows all candidate items that currently have the flat ₦100 (10,000 kobo)
-- placeholder price and are NOT marked as verified user prices.
-- ------------------------------------------------------------------------------
SELECT
  p.id AS user_id,
  p.shop_name,
  i.id AS item_id,
  i.name AS item_name,
  (i.sell_price_minor / 100.0) AS current_price_ngn,
  i.sell_price_source,
  i.created_at
FROM public.items i
JOIN public.profiles p ON p.id = i.user_id
WHERE i.sell_price_minor = 10000
  AND (i.sell_price_source = 'estimate' OR i.sell_price_source IS NULL)
ORDER BY p.shop_name, i.name;

-- ------------------------------------------------------------------------------
-- PART 2: TARGETED UPDATE (COMMENTED OUT BY DEFAULT)
-- Run this statement in the Supabase SQL Editor ONLY after inspecting the dry-run
-- output above. Only touches items where price is exactly ₦100 (10,000 minor)
-- AND source is 'estimate' (or unlabelled legacy placeholder).
-- ------------------------------------------------------------------------------
/*
UPDATE public.items
SET sell_price_minor = NULL,
    sell_price_source = NULL
WHERE sell_price_minor = 10000
  AND (sell_price_source = 'estimate' OR sell_price_source IS NULL);
*/
