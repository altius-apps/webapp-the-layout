// USAU marks a cancelled event by renaming it ("Hoasis 2026-cancelled",
// "River City Open (Cancelled)"). The DB flags it (usau_events.is_cancelled)
// but keeps the raw name until mobile renders the flag, so web strips the
// suffix wherever it shows the "Cancelled" label instead.
// Same pattern as the usau_events_flag_cancelled trigger.
const CANCELLED_SUFFIX = /[\s(–-]*\bcancell?ed\)?\s*$/i;

export function stripCancelledSuffix(name: string): string {
  // Only the tail can hold the suffix; the unanchored leading class goes
  // quadratic on a long name, so never run it over the whole string.
  const tail = name.slice(-64);
  return (name.slice(0, name.length - tail.length) + tail.replace(CANCELLED_SUFFIX, '')).trim();
}
