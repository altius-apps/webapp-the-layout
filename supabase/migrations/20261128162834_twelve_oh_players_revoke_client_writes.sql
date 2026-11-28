-- 12-0: drop client write grants on twelve_oh_players (2026-11-28), same as
-- the league-table revokes. RLS has one SELECT policy, so row writes were
-- already denied; TRUNCATE ignores RLS. Writers are the service-key backfill
-- scripts (scripts/backfill-twelve-oh*.ts); the UTCG RPCs that touch it are
-- SECURITY DEFINER.

revoke insert, update, delete, truncate on public.twelve_oh_players from public, anon, authenticated;
