// Pure parsing for wul-ingest — no network, no DB, so it runs under plain Deno.
//
// Source (since the league's 2026-11 move to Shopify): static JSON on the
// Shopify CDN. /pages/stats inlines two globals that index it:
//   window.WULS_YEARS = [2026, 2025, …]
//   window.WULS_FILES = {"wul-games-2026.json": "//westernultimateleague.com/cdn/shop/files/…?v=…", …}
// wul-games-{season}.json holds every game's full box score, postseason
// included. (wul-stats-{season}.json's player totals are regular-season only,
// so season totals are summed from the box scores here instead.)

export interface Team { id: string; name: string; abbr: string }

export interface SourceIndex {
  years: number[];
  files: Map<string, string>; // file name → absolute URL
}

type Cell = string | number | boolean | null;

interface SourceSide {
  team: string;
  abbr: string;
  stats: Cell[];     // tcols
  players: Cell[][]; // [handle, jersey, name, ...pcols]
}

interface SourceGame {
  date: string; // 'YYYY-MM-DD'
  post: boolean;
  away: SourceSide;
  home: SourceSide;
  tcols: string[];
  pcols: string[];
}

export interface GamesFile { games: Record<string, SourceGame> }

export interface GameRow {
  id: string;
  season: number;
  week_label: 'regular' | 'post';
  game_date: string;
  away_team_id: string;
  home_team_id: string;
  away_abbrev: string;
  home_abbrev: string;
  away_score: number;
  home_score: number;
  status: 'final';
}

export interface StatRow {
  game_id: string;
  team_id: string;
  player_name: string;
  jersey_number: string;
  goals: number;
  assists: number;
  blocks: number;
  turnovers: number;
  touches: number;
  o_points: number;
  d_points: number;
  points_played: number;
  plus_minus: number;
  stalls: number;
  callahans: number;
  hucks_completed: number;
  throw_yards: number;
  receive_yards: number;
  total_yards: number;
  completions: number;
  throws: number;
}

export interface PlayerRow {
  player_name: string;
  jersey_number: string;
  team_id: string;
  season: number;
  games_played: number;
  goals: number;
  assists: number;
  blocks: number;
  turnovers: number;
  touches: number;
  o_points: number;
  d_points: number;
  plus_minus: number;
  stalls: number;
  callahans: number;
  hucks_completed: number;
  yards_total: number;
}

export interface SeasonRows { games: GameRow[]; stats: StatRow[]; players: PlayerRow[]; unscored: number }

const SITE = 'https://westernultimateleague.com';

export function parseStatsPage(html: string): SourceIndex {
  const years = /window\.WULS_YEARS\s*=\s*(\[[^\]]*\])/.exec(html);
  const files = /window\.WULS_FILES\s*=\s*(\{[^}]*\})/.exec(html);
  if (!years || !files) {
    throw new Error('/pages/stats no longer inlines WULS_YEARS / WULS_FILES — the stats page layout changed.');
  }
  const map = new Map<string, string>();
  for (const [name, url] of Object.entries(JSON.parse(files[1]) as Record<string, string>)) {
    // The page decides what we fetch, so pin it to the league's own host.
    const u = new URL(url, SITE);
    if (u.protocol !== 'https:' || u.hostname !== new URL(SITE).hostname) {
      throw new Error(`WULS_FILES entry ${name} points off-site (${u.origin}).`);
    }
    map.set(name, u.toString());
  }
  return { years: (JSON.parse(years[1]) as number[]).sort((a, b) => a - b), files: map };
}

function colIndex(cols: string[], key: string, where: string): number {
  const i = cols.indexOf(key);
  if (i === -1) throw new Error(`${where}: column "${key}" missing from the source (columns changed).`);
  return i;
}

const int = (v: Cell): number => (typeof v === 'number' ? Math.trunc(v) : 0);
const num = (v: Cell): number => (typeof v === 'number' ? v : 0);

/** One season's games, box rows and per-player season totals. Ids keep the
 *  existing '{season}/{date}/{AWAY}-vs-{HOME}' shape with our abbrs, now with
 *  the source's real away/home. The source has no Callahan stat: callahans is
 *  always 0, and its `S` column (stalls on the mark) goes to stalls. */
export function buildSeason(file: GamesFile, season: number, teams: Team[]): SeasonRows {
  const byName = new Map(teams.map((t) => [t.name.toLowerCase(), t]));
  const team = (name: string): Team => {
    const t = byName.get(name.trim().toLowerCase());
    if (!t) throw new Error(`Unknown WUL team "${name}" in the ${season} games file — add it to wul_teams.`);
    return t;
  };

  const games: GameRow[] = [];
  const stats: StatRow[] = [];
  let unscored = 0;
  const sourceGames = Object.entries(file.games).sort(([, a], [, b]) => a.date.localeCompare(b.date));

  for (const [handle, g] of sourceGames) {
    // The date is part of the primary key, so its shape must be exact.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(g.date) || !g.date.startsWith(`${season}-`)) {
      throw new Error(`${handle}: date "${g.date}" isn't a ${season} YYYY-MM-DD date.`);
    }
    const away = team(g.away.team);
    const home = team(g.home.team);
    const id = `${season}/${g.date}/${away.abbr}-vs-${home.abbr}`;
    const gi = colIndex(g.tcols, 'G', handle);
    const awayScore = g.away.stats[gi];
    const homeScore = g.home.stats[gi];
    // Not played yet: only finals land here. Nothing writes fixtures since
    // wul-schedule-sync was removed (2026-11-28; its Google Sheets source is gone).
    if (typeof awayScore !== 'number' || typeof homeScore !== 'number') {
      unscored++;
      continue;
    }
    games.push({
      id, season, week_label: g.post ? 'post' : 'regular', game_date: g.date,
      away_team_id: away.id, home_team_id: home.id, away_abbrev: away.abbr, home_abbrev: home.abbr,
      away_score: awayScore, home_score: homeScore, status: 'final',
    });

    const c = (key: string) => colIndex(g.pcols, key, handle) + 3; // after handle, jersey, name
    const ix = {
      G: c('G'), A: c('A'), B: c('B'), T: c('T'), Tch: c('Tch'), OPP: c('OPP'), DPP: c('DPP'),
      PP: c('PP'), PM: c('+/-'), S: c('S'), HCom: c('HCom'), ThY: c('ThY'), RecY: c('RecY'),
      Y: c('Y'), Com: c('Com'), Th: c('Th'),
    };
    for (const [side, t] of [[g.away, away], [g.home, home]] as const) {
      for (const p of side.players) {
        if (p.length !== g.pcols.length + 3) throw new Error(`${handle}: player row width ${p.length} ≠ ${g.pcols.length + 3}.`);
        stats.push({
          game_id: id, team_id: t.id, player_name: String(p[2]).trim(), jersey_number: String(p[1] ?? '').trim(),
          goals: int(p[ix.G]), assists: int(p[ix.A]), blocks: int(p[ix.B]), turnovers: int(p[ix.T]),
          touches: int(p[ix.Tch]), o_points: int(p[ix.OPP]), d_points: int(p[ix.DPP]),
          points_played: int(p[ix.PP]), plus_minus: num(p[ix.PM]), stalls: int(p[ix.S]), callahans: 0,
          hucks_completed: int(p[ix.HCom]), throw_yards: int(p[ix.ThY]), receive_yards: int(p[ix.RecY]),
          total_yards: int(p[ix.Y]), completions: int(p[ix.Com]), throws: int(p[ix.Th]),
        });
      }
    }
  }

  // Season totals per (player, team), postseason included. Games are walked in
  // date order, so jersey_number ends up as the player's latest.
  const totals = new Map<string, PlayerRow>();
  for (const r of stats) {
    const key = `${r.player_name}\u0000${r.team_id}`;
    let t = totals.get(key);
    if (!t) {
      t = {
        player_name: r.player_name, jersey_number: r.jersey_number, team_id: r.team_id, season,
        games_played: 0, goals: 0, assists: 0, blocks: 0, turnovers: 0, touches: 0, o_points: 0,
        d_points: 0, plus_minus: 0, stalls: 0, callahans: 0, hucks_completed: 0, yards_total: 0,
      };
      totals.set(key, t);
    }
    t.jersey_number = r.jersey_number;
    t.games_played += 1;
    t.goals += r.goals; t.assists += r.assists; t.blocks += r.blocks; t.turnovers += r.turnovers;
    t.touches += r.touches; t.o_points += r.o_points; t.d_points += r.d_points;
    t.plus_minus += r.plus_minus; t.stalls += r.stalls; t.hucks_completed += r.hucks_completed;
    t.yards_total += r.total_yards;
  }
  // +/- comes in halves; summing floats leaves noise like 12.499999.
  for (const t of totals.values()) t.plus_minus = Math.round(t.plus_minus * 2) / 2;

  return { games, stats, players: [...totals.values()], unscored };
}
