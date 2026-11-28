// wul-ingest — WUL games, box scores and season totals → wul_* (2026-11-27).
//
// Replaces the Playwright GitHub Action that drove the old Shiny dashboard.
// Since the league's move to Shopify, its stats pages read static JSON from
// the Shopify CDN, so this is plain HTTP (see parse.ts for the source).
//
// Each run (pg_cron hourly Thu–Sun, Feb–June — see
// 20261128152304_wul_real_home_away_stalls.sql):
//   1. Fetch /pages/stats → the season list and the JSON file URLs.
//   2. For each target season, fetch wul-games-{season}.json and upsert
//      wul_games (status 'final'), wul_game_player_stats, then wul_players.
//      Idempotent. game_time is never written: the JSON has no time of day.
//
// Query params (manual runs): ?season=2025 | ?season=all (default: the newest
// season the site lists), &dryRun=1 to parse and count without writing.
// On failure: 500 + a Resend email.
//
// Auth: deployed with verify_jwt OFF like its siblings — the cron's key is a
// new-style sb_secret key, not a JWT, so the gateway check would reject it.
// Instead the caller's bearer must work as a secret key against the Auth admin
// API before anything runs.
//
// Secrets (set via supabase secrets): RESEND_API, SEND_EMAIL.
// Auto-injected by Supabase: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { buildSeason, parseStatsPage, type GamesFile, type Team } from './parse.ts';

const STATS_PAGE = 'https://westernultimateleague.com/pages/stats';
const UA = 'Mozilla/5.0 (the-layout/wul-ingest)';
const ALERT_TO = 'huntermay@altiusapps.com';
const BATCH = 500;

function db(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required');
  return createClient(url, key, { auth: { persistSession: false } });
}

// The biggest file today is ~400 KB.
const MAX_BYTES = 5_000_000;

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error(`${url} is ${text.length} bytes, over the ${MAX_BYTES} cap.`);
  return text;
}

async function upsert(supabase: SupabaseClient, table: string, rows: object[], onConflict: string) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await supabase.from(table).upsert(rows.slice(i, i + BATCH), { onConflict });
    if (error) throw new Error(`${table} upsert: ${error.message}`);
  }
}

interface SeasonResult { season: number; games: number; boxRows: number; players: number; unscored: number }

async function runIngest(supabase: SupabaseClient, seasonParam: string, dryRun: boolean): Promise<SeasonResult[]> {
  const index = parseStatsPage(await fetchText(STATS_PAGE));
  if (index.years.length === 0) throw new Error('/pages/stats lists no seasons.');

  let seasons: number[];
  if (seasonParam === 'all') seasons = index.years;
  else if (seasonParam === '') seasons = [index.years[index.years.length - 1]];
  else if (/^\d{4}$/.test(seasonParam) && index.years.includes(Number(seasonParam))) seasons = [Number(seasonParam)];
  else throw new Error(`season "${seasonParam}" isn't listed on /pages/stats (have ${index.years.join(', ')}).`);

  const { data: teamRows, error } = await supabase.from('wul_teams').select('id, name, abbr');
  if (error) throw error;
  const teams: Team[] = [];
  for (const t of (teamRows ?? []) as { id: string; name: string; abbr: string | null }[]) {
    if (!t.abbr) throw new Error(`wul_teams.${t.id} has no abbr — game ids need it.`);
    teams.push({ id: t.id, name: t.name, abbr: t.abbr });
  }

  const results: SeasonResult[] = [];
  for (const season of seasons) {
    // A listed season without its file is the site's own "not available yet"
    // state (pre-season), not a failure.
    const url = index.files.get(`wul-games-${season}.json`);
    if (!url) {
      results.push({ season, games: 0, boxRows: 0, players: 0, unscored: 0 });
      continue;
    }
    const rows = buildSeason(JSON.parse(await fetchText(url)) as GamesFile, season, teams);
    if (!dryRun) {
      const updated_at = new Date().toISOString();
      const stamp = <T extends object>(r: T[]) => r.map((x) => ({ ...x, updated_at }));
      await upsert(supabase, 'wul_games', stamp(rows.games), 'id');
      await upsert(supabase, 'wul_game_player_stats', stamp(rows.stats), 'game_id,team_id,player_name');
      await upsert(supabase, 'wul_players', stamp(rows.players), 'player_name,team_id,season');
    }
    results.push({ season, games: rows.games.length, boxRows: rows.stats.length, players: rows.players.length, unscored: rows.unscored });
  }
  return results;
}

async function sendAlert(errorMessage: string): Promise<boolean> {
  const apiKey = Deno.env.get('RESEND_API');
  const from = Deno.env.get('SEND_EMAIL');
  if (!apiKey || !from) {
    console.error('Cannot send alert — RESEND_API / SEND_EMAIL not set.');
    return false;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `The Layout <${from}>`,
      to: ALERT_TO,
      subject: '⚠️ WUL ingest failed',
      text:
        'The wul-ingest edge function failed.\n\n' +
        // Source text can end up in the message; keep the mail bounded.
        `Error:\n${errorMessage.slice(0, 500)}\n\n` +
        `Source: ${STATS_PAGE} (WULS_FILES → wul-games-{season}.json). ` +
        'A change to that page or the JSON layout is the most likely cause.',
    }),
  });
  if (!res.ok) console.error('Resend alert failed:', res.status, await res.text());
  return res.ok;
}

/** True when the bearer is a secret/service-role key for this project: only
 *  those can call the Auth admin API. */
async function callerHoldsSecretKey(req: Request): Promise<boolean> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = /^Bearer\s+(\S+)$/i.exec(req.headers.get('Authorization') ?? '')?.[1];
  if (!url || !key) return false;
  const caller = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await caller.auth.admin.listUsers({ page: 1, perPage: 1 });
  return !error;
}

Deno.serve(async (req) => {
  if (!(await callerHoldsSecretKey(req))) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  const params = new URL(req.url).searchParams;
  const dryRun = params.get('dryRun') === '1';
  try {
    const seasons = await runIngest(db(), (params.get('season') ?? '').trim().toLowerCase(), dryRun);
    return Response.json({ ok: true, dryRun, seasons });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[wul-ingest] failed:', message);
    const alertSent = await sendAlert(message);
    return Response.json({ ok: false, error: message, alertSent }, { status: 500 });
  }
});
