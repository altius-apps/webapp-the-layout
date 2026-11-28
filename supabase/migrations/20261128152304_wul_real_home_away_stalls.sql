-- WUL: real home/away, a stalls column, and the wul-ingest cron (2026-11-27).
-- Order: deploy the wul-ingest edge function first (the cron below calls it;
-- it first fires in February), then apply this, then run wul-ingest once with
-- ?season=all to confirm the source and the re-keyed rows line up.
--
-- The league moved its site to Shopify. Stats now come from static JSON on
-- its CDN (the wul-ingest edge function), replacing the Shiny dashboard +
-- Playwright GitHub Action. Verified 2026-11-27: the new source reproduces
-- every wul_games / wul_game_player_stats / wul_players value for 2022–2026.
--
-- 1. stalls: the old ingest wrote the source's S column (stalls on the mark)
--    into callahans. The source has no Callahan stat, so callahans is 0.
-- 2. The source has real home/away; the old ids put the alphabetically-first
--    slug "away". Ids keep the '{season}/{date}/{AWAY}-vs-{HOME}' shape; the
--    63 games whose real order differs get the new id and swapped sides.
--    Box rows follow through ON UPDATE CASCADE.
-- 3. Cron for wul-ingest.

alter table public.wul_game_player_stats add column if not exists stalls integer not null default 0;
alter table public.wul_players add column if not exists stalls integer not null default 0;

update public.wul_game_player_stats set stalls = callahans, callahans = 0 where callahans <> 0;
update public.wul_players set stalls = callahans, callahans = 0 where callahans <> 0;

alter table public.wul_game_player_stats
  drop constraint wul_game_player_stats_game_id_fkey,
  add constraint wul_game_player_stats_game_id_fkey
    foreign key (game_id) references public.wul_games(id) on delete cascade on update cascade;

do $$
declare n integer;
begin
  update public.wul_games g set
    id = m.new_id,
    away_team_id = g.home_team_id, home_team_id = g.away_team_id,
    away_abbrev = g.home_abbrev, home_abbrev = g.away_abbrev,
    away_score = g.home_score, home_score = g.away_score,
    updated_at = now()
  from (values
    ('2022/2022-03-11/AZ-vs-UT', '2022/2022-03-11/UT-vs-AZ'),
    ('2022/2022-03-12/AZ-vs-SEA', '2022/2022-03-12/SEA-vs-AZ'),
    ('2022/2022-03-19/BAY-vs-ORO', '2022/2022-03-19/ORO-vs-BAY'),
    ('2022/2022-04-02/ORO-vs-AZ', '2022/2022-04-02/AZ-vs-ORO'),
    ('2022/2022-04-09/LA-vs-UT', '2022/2022-04-09/UT-vs-LA'),
    ('2022/2022-04-17/LA-vs-AZ', '2022/2022-04-17/AZ-vs-LA'),
    ('2022/2022-05-01/ORO-vs-SEA', '2022/2022-05-01/SEA-vs-ORO'),
    ('2022/2022-05-15/SD-vs-SEA', '2022/2022-05-15/SEA-vs-SD'),
    ('2022/2022-05-15/ORO-vs-AZ', '2022/2022-05-15/AZ-vs-ORO'),
    ('2023/2023-03-11/LA-vs-BAY', '2023/2023-03-11/BAY-vs-LA'),
    ('2023/2023-03-12/AZ-vs-SEA', '2023/2023-03-12/SEA-vs-AZ'),
    ('2023/2023-03-18/BAY-vs-SD', '2023/2023-03-18/SD-vs-BAY'),
    ('2023/2023-03-19/ORO-vs-SEA', '2023/2023-03-19/SEA-vs-ORO'),
    ('2023/2023-03-25/LA-vs-AZ', '2023/2023-03-25/AZ-vs-LA'),
    ('2023/2023-03-26/BAY-vs-AZ', '2023/2023-03-26/AZ-vs-BAY'),
    ('2023/2023-04-08/AZ-vs-SD', '2023/2023-04-08/SD-vs-AZ'),
    ('2023/2023-04-08/COL-vs-UT', '2023/2023-04-08/UT-vs-COL'),
    ('2023/2023-04-16/LA-vs-AZ', '2023/2023-04-16/AZ-vs-LA'),
    ('2023/2023-04-23/COL-vs-BAY', '2023/2023-04-23/BAY-vs-COL'),
    ('2023/2023-04-29/BAY-vs-AZ', '2023/2023-04-29/AZ-vs-BAY'),
    ('2023/2023-05-05/ORO-vs-UT', '2023/2023-05-05/UT-vs-ORO'),
    ('2023/2023-05-06/LA-vs-SD', '2023/2023-05-06/SD-vs-LA'),
    ('2023/2023-05-06/SEA-vs-UT', '2023/2023-05-06/UT-vs-SEA'),
    ('2023/2023-05-13/COL-vs-SEA', '2023/2023-05-13/SEA-vs-COL'),
    ('2023/2023-05-14/COL-vs-ORO', '2023/2023-05-14/ORO-vs-COL'),
    ('2024/2024-03-23/COL-vs-AZ', '2024/2024-03-23/AZ-vs-COL'),
    ('2024/2024-03-30/BAY-vs-SEA', '2024/2024-03-30/SEA-vs-BAY'),
    ('2024/2024-03-30/AZ-vs-UT', '2024/2024-03-30/UT-vs-AZ'),
    ('2024/2024-04-20/COL-vs-UT', '2024/2024-04-20/UT-vs-COL'),
    ('2024/2024-04-20/AZ-vs-SD', '2024/2024-04-20/SD-vs-AZ'),
    ('2024/2024-04-27/BAY-vs-SD', '2024/2024-04-27/SD-vs-BAY'),
    ('2024/2024-05-04/COL-vs-SEA', '2024/2024-05-04/SEA-vs-COL'),
    ('2024/2024-05-11/SEA-vs-UT', '2024/2024-05-11/UT-vs-SEA'),
    ('2024/2024-05-11/BAY-vs-AZ', '2024/2024-05-11/AZ-vs-BAY'),
    ('2024/2024-06-01/COL-vs-SD', '2024/2024-06-01/SD-vs-COL'),
    ('2024/2024-06-02/COL-vs-UT', '2024/2024-06-02/UT-vs-COL'),
    ('2025/2025-04-05/BAY-vs-SEA', '2025/2025-04-05/SEA-vs-BAY'),
    ('2025/2025-04-12/SEA-vs-UT', '2025/2025-04-12/UT-vs-SEA'),
    ('2025/2025-04-12/COL-vs-AZ', '2025/2025-04-12/AZ-vs-COL'),
    ('2025/2025-04-19/AZ-vs-SD', '2025/2025-04-19/SD-vs-AZ'),
    ('2025/2025-04-19/BAY-vs-OR', '2025/2025-04-19/OR-vs-BAY'),
    ('2025/2025-04-26/SD-vs-SEA', '2025/2025-04-26/SEA-vs-SD'),
    ('2025/2025-04-26/COL-vs-UT', '2025/2025-04-26/UT-vs-COL'),
    ('2025/2025-05-17/OR-vs-SEA', '2025/2025-05-17/SEA-vs-OR'),
    ('2025/2025-05-17/BAY-vs-UT', '2025/2025-05-17/UT-vs-BAY'),
    ('2025/2025-05-18/COL-vs-SD', '2025/2025-05-18/SD-vs-COL'),
    ('2025/2025-06-08/BAY-vs-SD', '2025/2025-06-08/SD-vs-BAY'),
    ('2026/2026-03-14/AZ-vs-UT', '2026/2026-03-14/UT-vs-AZ'),
    ('2026/2026-03-15/LA-vs-BAY', '2026/2026-03-15/BAY-vs-LA'),
    ('2026/2026-03-28/BAY-vs-AZ', '2026/2026-03-28/AZ-vs-BAY'),
    ('2026/2026-03-29/COL-vs-OR', '2026/2026-03-29/OR-vs-COL'),
    ('2026/2026-04-03/SEA-vs-UT', '2026/2026-04-03/UT-vs-SEA'),
    ('2026/2026-04-04/OR-vs-UT', '2026/2026-04-04/UT-vs-OR'),
    ('2026/2026-04-11/COL-vs-SEA', '2026/2026-04-11/SEA-vs-COL'),
    ('2026/2026-04-12/LA-vs-AZ', '2026/2026-04-12/AZ-vs-LA'),
    ('2026/2026-04-19/BAY-vs-SD', '2026/2026-04-19/SD-vs-BAY'),
    ('2026/2026-04-25/COL-vs-BAY', '2026/2026-04-25/BAY-vs-COL'),
    ('2026/2026-05-03/LA-vs-SD', '2026/2026-05-03/SD-vs-LA'),
    ('2026/2026-05-09/COL-vs-UT', '2026/2026-05-09/UT-vs-COL'),
    ('2026/2026-05-16/OR-vs-SEA', '2026/2026-05-16/SEA-vs-OR'),
    ('2026/2026-05-30/BAY-vs-OR', '2026/2026-05-30/OR-vs-BAY'),
    ('2026/2026-05-30/AZ-vs-SD', '2026/2026-05-30/SD-vs-AZ'),
    ('2026/2026-05-30/LA-vs-SEA', '2026/2026-05-30/SEA-vs-LA')
  ) as m(old_id, new_id)
  where g.id = m.old_id;
  get diagnostics n = row_count;
  if n <> 63 then
    raise exception 'wul re-key: expected 63 games, updated %', n;
  end if;
end $$;

notify pgrst, 'reload schema';

-- Hourly on game days (Thu–Sun), Feb–June: the old GitHub Action's window.
-- Each run is the current season only: one ~400 KB fetch and ~1.7k upserted
-- rows, the same DB work the Action's psycopg ingest did.
select cron.schedule(
  'wul-ingest-hourly',
  '17 * * 2-6 4,5,6,0',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'usau_project_url') || '/functions/v1/wul-ingest',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'usau_service_role_key')
    ),
    body := '{}'::jsonb
  );
  $$
);
