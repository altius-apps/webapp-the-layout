-- 12-0: drop client write grants on the two baseline tables (2026-11-28), same
-- as twelve_oh_players_revoke_client_writes. RLS allows SELECT only, so row
-- writes were already denied; TRUNCATE ignores RLS. Writers are the service-key
-- backfill scripts (backfill-twelve-oh.ts, backfill-twelve-oh-league.ts); no DB
-- function touches either table.

revoke insert, update, delete, truncate on public.twelve_oh_baseline, public.twelve_oh_league_baselines
  from public, anon, authenticated;
