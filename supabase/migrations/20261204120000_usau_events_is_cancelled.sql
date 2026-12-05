-- Cancelled USAU events.
--
-- USAU marks a cancelled event by renaming it: "Name-cancelled", "Name- Cancelled",
-- "Name (Cancelled)", "Name Cancelled". One end-anchored pattern matches all 86
-- historical rows (2026-12-04). sync-events upserts `name` daily, so a rename
-- reaches us within a day and the trigger flags it.
--
-- Sticky: a later write without the suffix never clears the flag (USAU's event
-- page can carry the suffix before its calendar listing does). Un-cancelling is
-- a manual UPDATE.
--
-- The stored name is NOT pruned yet: mobile shares this table and the suffix is
-- its only cancellation cue until it renders is_cancelled. Prune once it does.

alter table public.usau_events
  add column if not exists is_cancelled boolean not null default false;

create or replace function public.usau_events_flag_cancelled()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.name ~* '\mcancell?ed\)?\s*$' then
    new.is_cancelled := true;
  end if;
  return new;
end;
$$;

revoke execute on function public.usau_events_flag_cancelled() from public, anon, authenticated;

drop trigger if exists usau_events_flag_cancelled on public.usau_events;
create trigger usau_events_flag_cancelled
  before insert or update of name on public.usau_events
  for each row execute function public.usau_events_flag_cancelled();

update public.usau_events set is_cancelled = true where name ~* '\mcancell?ed\)?\s*$';

-- Hoasis 2026: USAU's event page reads "Hoasis 2026-cancelled" (2026-12-04),
-- the stored name predates the rename.
update public.usau_events set is_cancelled = true where usau_slug = 'Hoasis-2026';

notify pgrst, 'reload schema';
