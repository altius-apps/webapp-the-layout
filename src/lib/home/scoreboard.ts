// Shapes the cross-league "Scoreboard" strip (top of home, ESPN-style).
//
// Pure functions over data the home page ALREADY fetched: no new reads on the
// render path (App Health Rule 1). Each league becomes one group of game chips
// (team logo + team color tick + score), and a league with nothing to show is
// dropped so the strip never renders an empty group.

import type { UfaGame } from '@/lib/ufa/types';
import { teamMeta } from '@/lib/ufa/teams';
import { gameUiState, formatStartDateShort } from '@/lib/ufa/format';
import { isAllStarGame, ufaPlayoffGames } from '@/lib/ufa/game-of-the-week';
import { ufaTitleSeasonGames } from '@/lib/home/season-phase';
import type { PulGame } from '@/lib/pul/data';
import type { WulGame } from '@/lib/wul/data';

export type ScoreboardState = 'live' | 'final' | 'upcoming';

export interface ScoreboardSide {
  abbr: string;
  score: number | null;
  logo: string | null;
  /** Team color, already chosen to read on the strip's dark background. */
  color: string;
  winner: boolean;
}

export interface ScoreboardItem {
  id: string;
  href: string;
  state: ScoreboardState;
  /** Top-left line: "FINAL", "LIVE", "DEC 7". */
  label: string;
  /** Optional round tag: "CHAMPIONSHIP", "SEMI". */
  tag?: string;
  away: ScoreboardSide;
  home: ScoreboardSide;
}

export interface ScoreboardGroup {
  league: string;
  logo: string;
  /** League identity color (same as its hero slide and league tile). */
  color: string;
  href: string;
  items: ScoreboardItem[];
}

const NEUTRAL = '#8C8A82';
/** Below this a color disappears against the strip's #0E0E0C. */
const MIN_LUMINANCE = 0.14;

function luminance(hex: string | null | undefined): number {
  if (!hex) return 0;
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  if (full.length !== 6) return 0;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Team primary when it reads on dark, else the accent, else neutral. */
export function colorOnDark(primary: string | null | undefined, accent?: string | null): string {
  if (primary && luminance(primary) >= MIN_LUMINANCE) return primary;
  if (accent && luminance(accent) >= MIN_LUMINANCE) return accent;
  return primary || accent || NEUTRAL;
}

function shortDate(iso: string | null): string {
  if (!iso) return 'TBD';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d)
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    .toUpperCase();
}

const segs = (id: string) => id.split('/').map(encodeURIComponent).join('/');

// ── UFA ─────────────────────────────────────────────────────────────────────

const ts = (g: UfaGame) => (g.startTimestamp ? new Date(g.startTimestamp).getTime() : 0);

const UFA_ROUND_TAG: Record<string, string | undefined> = { championship: 'CHAMPIONSHIP', semifinal: 'SEMI' };

function ufaItem(g: UfaGame, round?: string): ScoreboardItem {
  const st = gameUiState(g);
  const away = teamMeta(g.awayTeamID);
  const home = teamMeta(g.homeTeamID);
  const scored = st.isLive || st.isFinal;
  // The UFA API labels playoff weeks numerically ('week-16'), so the round
  // comes from the structural bracket read (ufaPlayoffGames), not the label.
  const tag = round ? UFA_ROUND_TAG[round] : undefined;
  return {
    id: `ufa:${g.gameID}`,
    href: `/g/${g.gameID}`,
    state: st.isLive ? 'live' : st.isFinal ? 'final' : 'upcoming',
    label: st.isLive ? 'LIVE' : st.isFinal ? 'FINAL' : formatStartDateShort(g).toUpperCase() || 'TBD',
    tag,
    away: {
      abbr: away.abbr,
      score: scored ? g.awayScore : null,
      logo: away.logo ?? null,
      color: colorOnDark(away.primary, away.accent),
      winner: st.isFinal && st.awayWin,
    },
    home: {
      abbr: home.abbr,
      score: scored ? g.homeScore : null,
      logo: home.logo ?? null,
      color: colorOnDark(home.primary, home.accent),
      winner: st.isFinal && st.homeWin,
    },
  };
}

/** Live first, then the next few upcoming, then the latest finals. */
export function ufaScoreboard(pool: UfaGame[], upcoming: UfaGame[]): ScoreboardItem[] {
  // The all-star exhibition has its own hero slide; keep it off the strip.
  const usable = pool.filter((g) => !gameUiState(g).isCancelled && !isAllStarGame(g));
  const rounds = new Map(ufaPlayoffGames(ufaTitleSeasonGames(usable)).map((p) => [p.game.gameID, p.round as string]));
  const live = usable.filter((g) => gameUiState(g).isLive).sort((a, b) => ts(a) - ts(b));
  const finals = usable
    .filter((g) => gameUiState(g).isFinal)
    .sort((a, b) => ts(b) - ts(a))
    .slice(0, 4);
  const seen = new Set<string>();
  const out: ScoreboardItem[] = [];
  for (const g of [...live, ...upcoming.slice(0, 3), ...finals]) {
    if (seen.has(g.gameID)) continue;
    seen.add(g.gameID);
    out.push(ufaItem(g, rounds.get(g.gameID)));
  }
  return out.slice(0, 6);
}

// ── PUL / WUL (same side shape) ─────────────────────────────────────────────

type SideLike = PulGame['home'];
type LeagueGameLike = { id: string; status: 'scheduled' | 'final'; gameDate: string | null; away: SideLike; home: SideLike };

function leagueItem(
  league: 'pul' | 'wul',
  g: LeagueGameLike,
  round?: string,
): ScoreboardItem {
  const final = g.status === 'final' && g.away.score !== null && g.home.score !== null;
  const aw = final && (g.away.score ?? 0) > (g.home.score ?? 0);
  const hw = final && (g.home.score ?? 0) > (g.away.score ?? 0);
  const side = (s: SideLike, winner: boolean): ScoreboardSide => ({
    abbr: s.abbrev,
    score: final ? s.score : null,
    logo: s.logoUrl,
    color: colorOnDark(s.accentColor),
    winner,
  });
  const tag = round === 'final' ? 'CHAMPIONSHIP' : round === 'semifinal' ? 'SEMI' : round === 'third' ? '3RD PLACE' : undefined;
  return {
    id: `${league}:${g.id}`,
    href: `/${league}/g/${segs(g.id)}`,
    state: final ? 'final' : 'upcoming',
    label: final ? 'FINAL' : shortDate(g.gameDate),
    tag,
    away: side(g.away, aw),
    home: side(g.home, hw),
  };
}

export function pulScoreboard(recent: { game: PulGame; round: string }[], featured: PulGame | null): ScoreboardItem[] {
  const items = recent.map((r) => leagueItem('pul', r.game, r.round));
  if (featured && featured.status === 'scheduled') items.unshift(leagueItem('pul', featured));
  return items.slice(0, 5);
}

export function wulScoreboard(recent: { game: WulGame; round: string }[], featured: WulGame | null): ScoreboardItem[] {
  const items = recent.map((r) => leagueItem('wul', r.game, r.round));
  if (featured && featured.status === 'scheduled') items.unshift(leagueItem('wul', featured));
  return items.slice(0, 5);
}
