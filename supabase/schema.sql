-- ============================================================
-- WeatherGPT — Supabase PostgreSQL Schema
-- Run this in the Supabase SQL Editor (project → SQL Editor)
-- ============================================================

-- ── Enable UUID generation ───────────────────────────────────
create extension if not exists "pgcrypto";

-- ── Table: sensor_readings ───────────────────────────────────
create table if not exists sensor_readings (
  id          uuid        primary key default gen_random_uuid(),
  device_id   text        not null default 'weather_station_01',
  temperature numeric(6,2),
  humidity    numeric(5,2),
  pressure    numeric(8,2),
  rain_mm     numeric(6,2) default 0,
  latitude    numeric(10,6),
  longitude   numeric(10,6),
  created_at  timestamptz not null default now()
);

-- Index for fast time-based queries
create index if not exists idx_sensor_readings_created_at
  on sensor_readings (created_at desc);

create index if not exists idx_sensor_readings_device_created
  on sensor_readings (device_id, created_at desc);

-- ── Table: user_queries ──────────────────────────────────────
create table if not exists user_queries (
  id          uuid        primary key default gen_random_uuid(),
  city_name   text,
  latitude    numeric(10,6),
  longitude   numeric(10,6),
  question    text        not null,
  ai_answer   text,
  created_at  timestamptz not null default now()
);

create index if not exists idx_user_queries_created_at
  on user_queries (created_at desc);

-- ── Row Level Security ───────────────────────────────────────
-- Backend uses service-role key (bypasses RLS).
-- RLS prevents anonymous frontend access to raw data.

alter table sensor_readings  enable row level security;
alter table user_queries     enable row level security;

-- Allow service-role (backend) full access — service role bypasses RLS by default.
-- If you want the frontend to read sensor data publicly (read-only), uncomment:
-- create policy "Public read sensor_readings"
--   on sensor_readings for select
--   using (true);

-- ── Helper view: latest reading per device ───────────────────
create or replace view latest_sensor as
  select distinct on (device_id) *
  from sensor_readings
  order by device_id, created_at desc;

-- ── Done ─────────────────────────────────────────────────────
-- After running this script:
-- 1. Go to Supabase → Settings → API
-- 2. Copy "Project URL"            → SUPABASE_URL in .env
-- 3. Copy "service_role" secret    → SUPABASE_SERVICE_ROLE_KEY in .env
-- Never expose the service_role key in frontend code.
