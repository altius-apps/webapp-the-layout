-- PUL / UFA / EUF / WFDF: drop client write grants (2026-11-28), same as
-- wul_revoke_client_writes. anon/authenticated held INSERT/UPDATE/DELETE/
-- TRUNCATE on these 17 tables. Every one has RLS with SELECT-only policies
-- (pul_sync_log: none), so row writes were already denied; TRUNCATE ignores
-- RLS. Writers are service-role edge functions (pul-games-sync, sync-ufa,
-- euf-ingest, wfdf-ingest), service-key scripts and postgres-role ingest.
-- The *_game_player_stats tables were already SELECT-only.

revoke insert, update, delete, truncate on
  public.euf_events, public.euf_games, public.euf_rosters, public.euf_teams,
  public.pul_games, public.pul_players, public.pul_sync_log, public.pul_teams,
  public.ufa_games, public.ufa_players, public.ufa_teams,
  public.wfdf_divisions, public.wfdf_events, public.wfdf_game_goals,
  public.wfdf_games, public.wfdf_rosters, public.wfdf_teams
  from public, anon, authenticated;
