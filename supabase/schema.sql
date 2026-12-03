-- ============================================================
-- WeatherGPT — Supabase PostgreSQL Schema
-- Offline-First AI Weather & Agro Advisory System
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor)
-- ============================================================

-- 1. Enable UUID generation extension
create extension if not exists "pgcrypto";

-- 2. Table: user_queries
-- Stores user questions asked to AI, responses, city and model used
create table if not exists user_queries (
  id          uuid primary key default gen_random_uuid(),
  session_id  text,
  city_name   text,
  latitude    numeric(10, 6),
  longitude   numeric(10, 6),
  question    text not null,
  ai_answer   text,
  model_used  text default 'llama3.2:1b',
  created_at  timestamptz not null default now()
);

-- Indexes for chronological and per-session queries
create index if not exists idx_user_queries_created_at
  on user_queries (created_at desc);
create index if not exists idx_user_queries_session_id
  on user_queries (session_id, created_at desc);

-- 3. Table: cached_forecasts
-- Stores cached forecasts and metadata for offline synchronization
create table if not exists cached_forecasts (
  id            uuid primary key default gen_random_uuid(),
  city_name     text,
  latitude      numeric(10, 6),
  longitude     numeric(10, 6),
  forecast_json jsonb,
  fetched_at    timestamptz,
  created_at    timestamptz not null default now()
);

-- Index for fetching latest cached forecast per location
create index if not exists idx_cached_forecasts_fetched_at
  on cached_forecasts (fetched_at desc);

-- 4. Row Level Security (RLS)
alter table user_queries enable row level security;
alter table cached_forecasts enable row level security;

-- Security Notice:
-- The backend uses the SUPABASE_SERVICE_ROLE_KEY which bypasses RLS safely on the server.
-- Frontend clients cannot read or write directly without server mediation, preventing data leaks.
