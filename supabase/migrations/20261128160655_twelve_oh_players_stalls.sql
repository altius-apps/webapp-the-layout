-- 12-0: stalls on twelve_oh_players (2026-11-28). WUL's source has no
-- Callahan stat (its S column, stalls on the mark, was ingested as callahans
-- until 2026-11-27), so WUL cards show stalls in that slot. Display only:
-- not a scoring dim. Filled by scripts/backfill-twelve-oh-league.ts wul.
alter table public.twelve_oh_players add column if not exists stalls integer not null default 0;

notify pgrst, 'reload schema';
