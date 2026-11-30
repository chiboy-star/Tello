-- Migration: 20261130000000_tour_step.sql
-- Description:
-- Adds tour_step integer column to profiles for interactive guided tour persistence.
-- Defaults to 0 (unstarted), increments as user advances through steps, -1 when completed or skipped.
-- Safe and idempotent.

alter table if exists profiles
  add column if not exists tour_step integer default 0;
