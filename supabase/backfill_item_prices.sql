-- ==============================================================================
-- Idempotent script: backfill_item_prices.sql
-- 
-- PURPOSE:
-- Resets unverified / speculative catalog prices to NULL so shop owners explicitly
-- set authentic prices, or import verified prices with URLs and evidence via:
--   pnpm exec tsx scripts/import-catalog-prices.ts <path-to-csv>
--
-- EXACT ROWS MODIFIED (IMPORTANT FOR EXISTING ACCOUNTS):
-- 1. Table `items` (Users' Shop Items):
--    - Target: WHERE (sell_price_source IS NULL OR sell_price_source <> 'user')
--    - Effect: Blanks `sell_price_minor` to NULL and `sell_price_source` to NULL.
--    - IMPACT: ANY item in your account that was imported from the starter catalog
--      or pre-populated without you manually editing/confirming its price will have
--      its price cleared. In the UI, these items will show "Set price".
--      Prices explicitly set/confirmed by you (where sell_price_source = 'user')
--      are NOT modified and will remain untouched.
--
-- 2. Table `catalog_items` (System Reference Catalog):
--    - Target: WHERE (ref_price_source IS NULL OR ref_price_source <> 'sourced_audit')
--    - Effect: Resets `ref_price_minor = NULL`, `ref_price_confidence = 'low'`,
--      and `ref_price_source = NULL`.
--    - IMPACT: Clears all speculative seed reference prices until authentic audited
--      prices are imported.
--
-- SAFETY & REPEATABILITY:
-- - Idempotent: Running this script multiple times produces the exact same state.
-- ==============================================================================

-- Reset all non-user prices to NULL so items cleanly display "Set price" in the UI
UPDATE items
SET sell_price_minor = NULL,
    sell_price_source = NULL
WHERE (sell_price_source IS NULL OR sell_price_source <> 'user');

-- Clear speculative reference prices in catalog_items until authentic CSV is imported
UPDATE catalog_items
SET ref_price_minor = NULL,
    ref_price_confidence = 'low',
    ref_price_source = NULL
WHERE ref_price_source IS NULL OR ref_price_source <> 'sourced_audit';
