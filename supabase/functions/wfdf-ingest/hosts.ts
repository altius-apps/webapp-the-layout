// WFDF results hosts this function may fetch from (2026-11-28).
//
// Exact list, no wildcards: every WFDF event now lives as a path on
// results.wfdf.sport. The old per-event hosts (wbuc/wjuc/wmucc.wfdf.sport,
// results.pauc.sport) only 301 to its root. A new host must be added here before
// ingest or discover will follow it. Was any *.sport, which let any .sport
// domain linked from the index steer our fetches.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

const RESULTS_HOSTS = new Set(['results.wfdf.sport']);
const MAX_REDIRECTS = 5;
// Per hop, body read included: the signal also aborts a stalled body.
const FETCH_TIMEOUT_MS = 20_000;

export function isResultsHost(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && u.port === '' && !u.username && !u.password &&
      RESULTS_HOSTS.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** fetch() that re-checks the host on every redirect hop. The final response's
 *  `url` is the last hop, so callers can still read where a redirect landed. */
export async function fetchResults(url: string, init: RequestInit = {}): Promise<Response> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isResultsHost(current)) throw new Error(`refusing non-WFDF host: ${current}`);
    const res = await fetch(current, {
      ...init,
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const loc = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!loc) return res;
    await res.body?.cancel();
    current = new URL(loc, current).href;
  }
  throw new Error(`too many redirects from ${url}`);
}

/** A known season keeps its stored location. Ingest upserts on season_id
 *  alone, so any allow-listed page claiming a known season would otherwise
 *  overwrite that row's source_origin / static_base / logo_url. Operator
 *  override: body { "repoint": true } on a single-base call; crons never send it.
 *  Matched on lowercase alphanumerics, so "Wbuc2025" / "wbuc_2025" can't slip
 *  past as a parallel row (the upsert key is exact-match text). */
export async function assertSeasonLocation(
  supabase: SupabaseClient,
  seasonId: string,
  sourceOrigin: string,
  staticBase: string | null,
  repoint: boolean,
): Promise<void> {
  if (repoint) return;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  // Whole table: ~20 rows, grows by a handful a year.
  const { data, error } = await supabase
    .from('wfdf_events')
    .select('season_id, source_origin, static_base');
  if (error) throw error;
  const known = (data ?? []).find((e: any) => norm(String(e.season_id)) === norm(seasonId));
  if (
    known &&
    (known.season_id !== seasonId ||
      known.source_origin !== sourceOrigin ||
      (known.static_base ?? null) !== staticBase)
  ) {
    throw new Error(
      `${seasonId} matches stored ${known.season_id} at ${known.source_origin}${known.static_base ?? ''}, not ` +
        `${sourceOrigin}${staticBase ?? ''}; pass repoint:true to move it`,
    );
  }
}
