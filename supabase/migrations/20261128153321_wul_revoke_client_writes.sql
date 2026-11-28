-- WUL: drop client write grants (2026-11-28).
-- anon/authenticated held INSERT/UPDATE/DELETE/TRUNCATE on wul_games,
-- wul_players and wul_teams (RLS has SELECT-only policies, so writes were
-- already denied — TRUNCATE is not covered by RLS). Writers are the
-- wul-ingest / wul-schedule-sync edge functions on the service role.
-- Leaves these three matching wul_game_player_stats: SELECT, REFERENCES, TRIGGER,
-- MAINTAIN (PG17 default; no API path reaches it).

revoke insert, update, delete, truncate on public.wul_games, public.wul_players, public.wul_teams
  from public, anon, authenticated;
