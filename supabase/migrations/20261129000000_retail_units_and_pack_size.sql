-- Migration: 20261129000000_retail_units_and_pack_size.sql
-- Description:
-- 1. Ensure catalog retail units represent single consumer units (Chi Exotic & Hollandia -> 'pack').
-- 2. Add pack_size & pack_unit metadata to catalog_items for Purchases bulk conversion.
-- 3. Add profiles.tour_seen_at for skippable welcome tour persistence.
-- 4. Ensure items.sell_price_source column exists with check constraint.
-- 5. Safe & idempotent: repeatable without side effects, leaves users' existing items untouched.

-- 1. Add pack metadata columns to catalog_items
alter table if exists catalog_items
  add column if not exists pack_size integer,
  add column if not exists pack_unit text;

-- 2. Reconcile retail units: single consumer units for retail
update catalog_items
set unit = 'pack',
    pack_size = 10,
    pack_unit = 'carton'
where name in ('Chi Exotic Juice 1L', 'Hollandia Yoghurt 1L');

-- 3. Update pack metadata for wholesaleable catalog items
update catalog_items set pack_size = 40, pack_unit = 'carton' where name in ('Indomie Chicken', 'Indomie Onion');
update catalog_items set pack_size = 40, pack_unit = 'carton' where name = 'Indomie Superpack';
update catalog_items set pack_size = 12, pack_unit = 'pack of 12' where name in ('Coca-Cola 50cl', 'Fanta Orange 50cl', 'Sprite 50cl', 'Pepsi 50cl');
update catalog_items set pack_size = 24, pack_unit = 'pack of 24' where name in ('Amstel Malta', 'Maltina Can');
update catalog_items set pack_size = 20, pack_unit = 'bag' where name = 'Pure Water';
update catalog_items set pack_size = 12, pack_unit = 'carton' where name = 'Peak Milk Tin';
update catalog_items set pack_size = 50, pack_unit = 'roll' where name in ('Peak Milk Sachet', 'Milo Sachet', 'Dano Milk Sachet');

-- 4. Welcome Tour seen timestamp & default margin on profiles
alter table if exists profiles
  add column if not exists tour_seen_at timestamptz,
  add column if not exists default_profit_margin_percent integer default 20;

-- 5. Items sell_price_source tracking
alter table if exists items
  add column if not exists sell_price_source text check (sell_price_source in ('estimate', 'user'));

-- 6. Insert missing everyday staples as single retail units (safe: where not exists)
insert into catalog_items (category, name, unit, pack_size, pack_unit, aliases, business_types, is_default, sort_order)
select 'food', 'Eggs', 'piece', 30, 'crate', '{"egg","crate of eggs","fresh eggs"}', '{retail,wholesale}', true, 76
where not exists (select 1 from catalog_items where name = 'Eggs');

insert into catalog_items (category, name, unit, aliases, business_types, is_default, sort_order)
select 'food', 'Yam', 'tuber', '{"yam tuber","ji","isu"}', '{retail,wholesale}', true, 77
where not exists (select 1 from catalog_items where name = 'Yam');

insert into catalog_items (category, name, unit, aliases, business_types, is_default, sort_order)
select 'food', 'Plantain', 'bunch', '{"ripe plantain","unripe plantain","dodo","oghede"}', '{retail,wholesale}', true, 78
where not exists (select 1 from catalog_items where name = 'Plantain');

insert into catalog_items (category, name, unit, aliases, business_types, is_default, sort_order)
select 'food', 'Onions', 'piece', '{"onion","red onions","alubosa","albasa"}', '{retail,wholesale}', true, 79
where not exists (select 1 from catalog_items where name = 'Onions');

insert into catalog_items (category, name, unit, aliases, business_types, is_default, sort_order)
select 'food', 'Tomatoes', 'piece', '{"fresh tomatoes","tomato","tomati"}', '{retail,wholesale}', true, 80
where not exists (select 1 from catalog_items where name = 'Tomatoes');

insert into catalog_items (category, name, unit, aliases, business_types, is_default, sort_order)
select 'food', 'Fresh Pepper', 'portion', '{"pepper","ata rodo","scotch bonnet","habanero"}', '{retail,wholesale}', true, 81
where not exists (select 1 from catalog_items where name = 'Fresh Pepper');

insert into catalog_items (category, name, unit, pack_size, pack_unit, aliases, business_types, is_default, sort_order)
select 'everyday', 'Biro (Ballpoint Pen)', 'piece', 50, 'pack', '{"pen","biro","blue biro","black biro"}', '{retail,wholesale}', true, 82
where not exists (select 1 from catalog_items where name = 'Biro (Ballpoint Pen)');

insert into catalog_items (category, name, unit, aliases, business_types, is_default, sort_order)
select 'everyday', 'Recharge Card', 'card', '{"mtn card","airtel card","glo card","airtime"}', '{retail,wholesale}', true, 83
where not exists (select 1 from catalog_items where name = 'Recharge Card');
