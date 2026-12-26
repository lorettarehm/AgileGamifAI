-- Neon schema for AgileGamifAI (issue #137)
-- Adapted from supabase/migrations/20250606005301_round_ember.sql and
-- 20250606010203_autumn_shore.sql, WITHOUT row-level security or public
-- policies: only the Netlify function (DATABASE_URL, server-side) connects.
--
-- Run once in the Neon SQL editor (or: psql "$DATABASE_URL" -f this file).

CREATE TABLE IF NOT EXISTS liked_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_data jsonb NOT NULL,
  prompt text,
  created_at timestamptz DEFAULT now(),
  popularity integer DEFAULT 0
);

CREATE INDEX IF NOT EXISTS liked_games_popularity_idx
  ON liked_games (popularity DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS liked_games_title_idx
  ON liked_games ((game_data->>'title'));
