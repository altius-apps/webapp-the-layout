-- WUL: drop the wul-schedule-sync-daily cron (2026-11-28). It read the
-- Google Sheets embedded in the old Squarespace /{season}-schedule pages, gone
-- since the league moved to Shopify (2026-11); it ran daily and wrote nothing.
-- wul-ingest-hourly (static JSON from /pages/stats) is now the only WUL cron.
-- The wul-schedule-sync edge function is still deployed, just unscheduled.

select cron.unschedule(jobid) from cron.job where jobname = 'wul-schedule-sync-daily';
