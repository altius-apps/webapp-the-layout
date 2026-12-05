// Multi-league "Up next" / "Recent results" section for the home page.
//
// Renders a section with an eyebrow header that matches GameGridSection's style,
// followed by per-league sub-rows. Each sub-row has a small subordinate league
// label above that league's cards. Omits any row with no data (caller filters
// empty leagues before building the rows array).
//
// Server component — no 'use client'. All tokens from the project design system.

import React from 'react';
import Link from 'next/link';
import type { UfaGame } from '@/lib/ufa/types';
import type { PulGame } from '@/lib/pul/data';
import type { WulGame } from '@/lib/wul/data';
import type { UsauEventSummary } from '@/lib/usau/data';
import type { UsauFeedCard, UsauMajorWithChampions, UsauSeriesStageCard } from '@/lib/usau/data';
import { FLIGHT_LABELS } from '@/lib/usau/flights';
import { seriesListHref, seriesUnitLabel, seriesUnitNoun } from '@/lib/league';
import { GameTile } from '@/components/home/game-grid-section';
import { PulTeamLogo } from '@/components/pul-team-logo';
import { WulTeamLogo } from '@/components/wul-team-logo';
import { UsauTeamLogo } from '@/components/usau/usau-team-logo';
import { usauToday } from '@/lib/today';

// ─── Public interfaces ────────────────────────────────────────────────────────

export interface LeagueRow {
  leagueKey: string;        // 'UFA' | 'USAU' | 'PUL' | 'WUL'
  content: React.ReactNode; // cards for that league (pre-assembled by caller)
}

export interface MultiLeagueGridSectionProps {
  title: string;            // e.g. "Up next"
  rows: LeagueRow[];        // only leagues with data included
  rightLink?: { label: string; href: string };
}

// ─── Section component ────────────────────────────────────────────────────────

export function MultiLeagueGridSection({
  title,
  rows,
  rightLink,
}: MultiLeagueGridSectionProps) {
  if (rows.length === 0) return null;

  return (
    <section aria-label={title} className="px-5 lg:px-12 pt-1 pb-6 lg:pb-8">
      {/* Eyebrow header — matches GameGridSection exactly */}
      <div className="flex items-baseline justify-between mb-4">
        <span className="font-sans text-[10.5px] font-bold tracking-[0.18em] uppercase text-muted">
          {title}
        </span>
        {rightLink && (
          <Link
            href={rightLink.href}
            className="text-[11px] font-bold tracking-[0.14em] uppercase text-ink no-underline inline-flex items-center gap-1.5 hover:text-accent transition-colors"
          >
            {rightLink.label}
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 8H13M13 8L8.5 3.5M13 8L8.5 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
            </svg>
          </Link>
        )}
      </div>

      {/* Per-league sub-rows */}
      <div className="flex flex-col gap-5">
        {rows.map((row) => (
          <div key={row.leagueKey}>
            {/* Subordinate league label — subtle, under the section eyebrow */}
            <div className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase text-faint mb-2.5">
              {row.leagueKey}
            </div>
            {row.content}
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── UFA tile grid ────────────────────────────────────────────────────────────
// Renders UFA games in the same 1/2/4-col responsive grid as GameGridSection,
// using the exported GameTile so markup stays 100% consistent.

export function UfaTileGrid({ games }: { games: UfaGame[] }) {
  if (games.length === 0) return null;
  // Horizontal scroll carousel — a weekend has more than 4 games, so a fixed
  // 4-col grid clipped the rest. Each tile is a fixed-width snap target; the
  // row scrolls (swipe on touch, scrollbar on desktop). The carousel stays
  // CONTAINED within the section's own padding (no negative-margin bleed) so
  // the first card's left edge and the row's right edge align with the
  // USAU/PUL/WUL cards below.
  return (
    <div className="overflow-x-auto overscroll-x-contain scroll-smooth snap-x snap-mandatory">
      <div className="flex gap-3 w-max">
        {games.map((g) => (
          <div key={g.gameID} className="snap-start shrink-0 w-[280px] sm:w-[320px]">
            <GameTile game={g} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── USAU "Up next" event card ────────────────────────────────────────────────
// Compact tournament card for the current USAU event. Lighter surface style
// (not the dark stadium look of the hero carousel). Includes the event name,
// date range, and a "View →" link to /usau/events/{slug}.

function formatDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return '';
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };
  if (start && end && start !== end) return `${fmt(start)} – ${fmt(end)}`;
  if (start) return fmt(start);
  return fmt(end!);
}

export function UsauUpNextCard({ event }: { event: UsauEventSummary }) {
  const dateRange = formatDateRange(event.startDate, event.endDate);

  // teamId → gender division, from the event's own teams. Used to resolve the
  // correct logo per team (a "Pool A" bracket name carries no gender, so we
  // must look the team up rather than guess the division from the bracket).
  const divByTeamId = new Map<string, string | null>();
  for (const t of event.teams) divByTeamId.set(t.teamId, t.genderDivision);

  // Show up to 4 pool games (scored). Detect pools by BRACKET NAME, not
  // round='pool' — the ultirzr ingest tags most pool games round='other', so
  // filtering on round would show nothing for the many events ingested that
  // way (matches how UsauEventDetail and the pool-leader card detect pools).
  const poolGames = event.games
    .filter(
      (g) =>
        (g.bracketName ?? '').toLowerCase().startsWith('pool') &&
        (g.scoreA !== null || g.scoreB !== null),
    )
    .slice(0, 4);

  return (
    <div className="flex flex-col gap-3">
      {/* Event header card */}
      <Link
        href={`/usau/events/${event.slug}`}
        className="group bg-surface rounded-card shadow-card px-4 py-3.5 flex flex-col gap-1.5 transition-shadow hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="font-tight font-semibold text-[14px] text-ink leading-snug">
            {event.name}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-[0.12em] uppercase text-accent flex-shrink-0">
            View
            <svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 8H13M13 8L8.5 3.5M13 8L8.5 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
            </svg>
          </span>
        </div>
        {dateRange && (
          <span className="font-mono text-[10.5px] text-faint tracking-[0.06em]">{dateRange}</span>
        )}
      </Link>

      {/* Pool game mini-cards */}
      {poolGames.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {poolGames.map((g) => (
            <UsauPoolGameMini
              key={g.id}
              game={g}
              eventSlug={event.slug}
              divA={g.teamAId ? divByTeamId.get(g.teamAId) ?? null : null}
              divB={g.teamBId ? divByTeamId.get(g.teamBId) ?? null : null}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function UsauPoolGameMini({
  game,
  eventSlug,
  divA,
  divB,
}: {
  game: UsauEventSummary['games'][number];
  eventSlug: string;
  /** Real gender division per team (from event.teams) — drives logo lookup.
   *  Bracket/pool names carry no gender, so we must pass the team's own. */
  divA: string | null;
  divB: string | null;
}) {
  const aName = game.teamAName ?? '?';
  const bName = game.teamBName ?? '?';
  const aScore = game.scoreA;
  const bScore = game.scoreB;
  const hasScore = aScore !== null && bScore !== null;
  const aWin = hasScore && aScore! > bScore!;
  const bWin = hasScore && bScore! > aScore!;

  return (
    <Link
      href={`/usau/events/${eventSlug}`}
      className="bg-surface rounded-card-sm shadow-soft px-3 py-2 flex flex-col gap-1 transition-shadow hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      {/* Team A */}
      <div className={['flex items-center justify-between', bWin ? 'opacity-55' : ''].join(' ')}>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex rounded-full overflow-hidden flex-shrink-0">
            <UsauTeamLogo name={aName} genderDivision={divA} size={16} />
          </span>
          <span className="font-tight text-[13px] text-ink truncate">{aName}</span>
        </div>
        <span className="font-mono font-bold text-[13px] text-ink tabular ml-2 flex-shrink-0">
          {hasScore ? aScore : '–'}
        </span>
      </div>
      {/* Team B */}
      <div className={['flex items-center justify-between', aWin ? 'opacity-55' : ''].join(' ')}>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex rounded-full overflow-hidden flex-shrink-0">
            <UsauTeamLogo name={bName} genderDivision={divB} size={16} />
          </span>
          <span className="font-tight text-[13px] text-ink truncate">{bName}</span>
        </div>
        <span className="font-mono font-bold text-[13px] text-ink tabular ml-2 flex-shrink-0">
          {hasScore ? bScore : '–'}
        </span>
      </div>
    </Link>
  );
}

// ─── USAU "Recent results" major champion card ────────────────────────────────
// Shows one completed major (TCT event) with its champion(s) derived from finals.

function TrophyIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 4h12v3a6 6 0 0 1-12 0V4Z M6 5H3v2a3 3 0 0 0 3 3 M18 5h3v2a3 3 0 0 1-3 3 M9 14.5h6 M10 18h4 M9 18h6v2H9z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UsauMajorCard({ major }: { major: UsauMajorWithChampions }) {
  const dateRange = formatDateRange(major.startDate, major.endDate);
  // Still being played (or ends today) → "In progress", not "Results pending".
  const inProgress = (major.endDate ?? major.startDate ?? '') >= usauToday();
  // Card is a container (not a single anchor) so each division row can be its
  // own link into that division's bracket — nested anchors are invalid HTML.
  return (
    <div className="group h-full bg-surface rounded-card shadow-card px-4 py-3.5 flex flex-col gap-2.5 transition-shadow hover:shadow-lift">
      {/* Event header → event overview (all divisions) */}
      <Link
        href={`/usau/events/${major.slug}`}
        className="flex flex-col gap-0.5 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="font-tight font-semibold text-[13px] text-ink leading-snug line-clamp-2 group-hover:text-accent transition-colors">
            {major.name}
          </span>
          {major.flight && (
            <span className="shrink-0 mt-0.5 text-[8.5px] font-bold tracking-[0.12em] uppercase font-tight text-accent bg-accent/10 rounded-full px-2 py-0.5">
              {FLIGHT_LABELS[major.flight]}
            </span>
          )}
        </div>
        {dateRange && (
          <span className="font-mono text-[10px] text-faint tracking-[0.06em]">{dateRange}</span>
        )}
      </Link>

      {/* Champions — each row links to that division's bracket */}
      <div className="flex flex-col gap-2">
        {major.champions.length === 0 ? (
          <span className="font-mono text-[9.5px] text-faint tracking-[0.1em] uppercase">
            {major.cancelledFinals?.length ? 'Final cancelled' : inProgress ? 'In progress' : 'Results pending'}
          </span>
        ) : (
          major.champions.map((c) => (
            <Link
              key={c.division}
              href={`/usau/events/${major.slug}?div=${c.division.toLowerCase()}`}
              className="flex items-center gap-2 no-underline rounded-card-sm -mx-1 px-1 py-0.5 hover:bg-[rgb(var(--ink)/0.04)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="text-accent flex-shrink-0">
                <TrophyIcon />
              </span>
              <span className="inline-flex rounded-full overflow-hidden flex-shrink-0">
                <UsauTeamLogo name={c.teamName} genderDivision={c.division} size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-tight text-[13px] text-ink font-semibold truncate">{c.teamName}</div>
                <div className="font-mono text-[9.5px] text-faint tracking-[0.1em] uppercase">
                  {c.division}
                  {c.viaPoolRecord && <span className="text-accent"> · Pool leader</span>}
                </div>
              </div>
            </Link>
          ))
        )}
        {/* Divisions whose final was cancelled while others were decided —
            named per division (mirrors the champion rows' division subtitle)
            so the missing one doesn't read as "not scraped yet". */}
        {major.champions.length > 0 &&
          major.cancelledFinals?.map((division) => (
            <span
              key={division}
              className="font-mono text-[9.5px] text-faint tracking-[0.1em] uppercase"
            >
              {division} · Final cancelled
            </span>
          ))}
      </div>
    </div>
  );
}

// ─── USAU series stage card ──────────────────────────────────────────────────
// One card for a whole stage ("2026 USAU Sectionals") on the results feed, in
// place of its per-division member events; opens the stage's tournament list.

/** Names listed on a stage card before "+N more" (Hunter, 2026-12-05): 27 Club
 *  sections and ~40 College conferences don't all need to show. */
const SERIES_GROUP_NAME_CAP = 16;

function UsauSeriesCard({ card }: { card: UsauSeriesStageCard }) {
  const dateRange = formatDateRange(card.startDate, card.endDate);
  const inProgress = (card.endDate ?? card.startDate ?? '') >= usauToday();
  const unit = `${seriesUnitNoun(card.stage)}s`;
  const groupNames = card.groupNames ?? [];
  const shownNames = groupNames.slice(0, SERIES_GROUP_NAME_CAP);
  const hiddenNames = groupNames.length - shownNames.length;
  return (
    <Link
      href={seriesListHref('scores', card)}
      className="group h-full bg-surface rounded-card shadow-card px-4 py-3.5 flex flex-col gap-2.5 no-underline transition-shadow hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <div className="flex flex-col gap-0.5">
        <div className="flex items-start justify-between gap-2">
          <span className="font-tight font-semibold text-[13px] text-ink leading-snug line-clamp-2 group-hover:text-accent transition-colors">
            {card.name}
          </span>
          <span className="shrink-0 mt-0.5 text-[8.5px] font-bold tracking-[0.12em] uppercase font-tight text-accent bg-accent/10 rounded-full px-2 py-0.5">
            Series
          </span>
        </div>
        {dateRange && (
          <span className="font-mono text-[10px] text-faint tracking-[0.06em]">{dateRange}</span>
        )}
      </div>
      {/* Desktop has the room the champion rows take on the neighbouring card. */}
      {groupNames.length > 0 && (
        <p className="hidden lg:block font-tight text-[11px] leading-[1.6] text-muted">
          {/* Lines break only between names, never inside "North New England". */}
          {shownNames.map((name, i) => (
            <React.Fragment key={name}>
              <span className="whitespace-nowrap">
                {name}
                {(i < shownNames.length - 1 || hiddenNames > 0) && ' ·'}
              </span>{' '}
            </React.Fragment>
          ))}
          {hiddenNames > 0 && <span className="whitespace-nowrap text-faint">+{hiddenNames} more</span>}
        </p>
      )}
      <div className="mt-auto flex items-center justify-between gap-3">
        <span className="font-mono text-[9.5px] text-faint tracking-[0.1em] uppercase">
          {seriesUnitLabel(card.stage, card.groupCount)} · {inProgress ? 'In progress' : 'Complete'}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-[0.12em] uppercase text-accent flex-shrink-0">
          All {unit}
          <svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3 8H13M13 8L8.5 3.5M13 8L8.5 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
          </svg>
        </span>
      </div>
    </Link>
  );
}

export function UsauMajorGrid({
  majors,
  fill = false,
}: {
  majors: UsauFeedCard[];
  /**
   * `fill` → full-width responsive 2-column grid with equal-height cards
   * (the Scores feed, where the section owns the whole width). Default → fixed
   * 360px cards that wrap, so on the home multi-league section a USAU card is
   * the same size as the sibling PUL/WUL/UFA cards instead of spanning it.
   */
  fill?: boolean;
}) {
  if (majors.length === 0) return null;
  // On the HOME page, events with no champions yet ("Results pending") sink to
  // the bottom so finished tournaments lead — a home teaser wants results, not
  // empty cards. Array.sort is stable, so date order holds within each group.
  //
  // On the SCORES feed (`fill`) that sinking is wrong: it buried a tournament
  // being played RIGHT NOW under last weekend's finished ones, which is exactly
  // when its scores matter most (Hunter, 2026-08-22 — the Elite Select
  // Challenge sat below Aug 15–16 events all weekend). There the upstream
  // date-then-flight order stands as-is.
  const pending = (c: UsauFeedCard) => c.kind === 'event' && c.champions.length === 0;
  const ordered = fill
    ? majors
    : [...majors].sort((a, b) => Number(pending(a)) - Number(pending(b)));

  if (fill) {
    // One column on mobile, two on desktop; each card fills its column (no
    // horizontal dead space) and stretches to the row's tallest card (h-full)
    // so rows read as clean, matched pairs. Mirrors the UFA feed's grid.
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
        {ordered.map((m) =>
          m.kind === 'series' ? (
            <UsauSeriesCard key={m.id} card={m} />
          ) : (
            <UsauMajorCard key={m.slug} major={m} />
          ),
        )}
      </div>
    );
  }

  // Home multi-league section: same responsive 4-up grid as the sibling
  // UFA/PUL/WUL rows so all four league rows align column-for-column.
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
      {ordered.map((m) => (
        <div key={m.kind === 'series' ? m.id : m.slug} className="w-full">
          {m.kind === 'series' ? <UsauSeriesCard card={m} /> : <UsauMajorCard major={m} />}
        </div>
      ))}
    </div>
  );
}

// ─── PUL / WUL recent-results round labels ───────────────────────────────────
// Both leagues' "Recent results" row shows up to 4 cards: the championship
// final, both semifinals, and (to fill the row) the latest regular-season
// game — neither league has quarterfinals. `round` picks the label + whether
// the card gets championship (trophy) styling: ONLY 'final' does, never a
// semifinal or regular-season game.

export type RecentRound = 'final' | 'semifinal' | 'regular';

/** Humanize a raw weekLabel for the card's round line, given its resolved round.
 *  'regular' games show their actual week ("Week 10") rather than a generic
 *  label; 'final'/'semifinal' show the round name regardless of the raw label
 *  text (PUL's is already 'finals'/'semifinals'; WUL's raw label is just
 *  'post' for all postseason games, so the round text carries the meaning). */
function formatRoundLabel(round: RecentRound, weekLabel: string): string {
  if (round === 'final') return 'Championship';
  if (round === 'semifinal') return 'Semifinal';
  const m = weekLabel.match(/^week-(\d+)$/i);
  if (m) return `Week ${m[1]}`;
  return 'Regular season';
}

// ─── PUL recent game card ────────────────────────────────────────────────────
// Compact card sized for a 4-up grid (matches UfaTileGrid's GameTile density).
// Matches pul-scores ScoreCard style but self-contained (no async fetch).

function pulGameHref(id: string): string {
  return id.split('/').map(encodeURIComponent).join('/');
}

function wulGameHref(id: string): string {
  return id.split('/').map(encodeURIComponent).join('/');
}

export function PulRecentCard({ game, round }: { game: PulGame; round: RecentRound }) {
  const { away, home } = game;
  const awayWin = away.score !== null && home.score !== null && away.score > home.score;
  const homeWin = away.score !== null && home.score !== null && home.score > away.score;
  const isChampion = round === 'final';

  const cardClass = [
    'group h-full bg-surface rounded-card px-4 py-3.5 flex flex-col gap-2.5 transition-shadow duration-150',
    isChampion ? 'shadow-card ring-1 ring-accent/40 hover:shadow-lift' : 'shadow-card hover:shadow-lift',
    'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
  ].join(' ');

  return (
    <Link href={`/pul/g/${pulGameHref(game.id)}`} className={cardClass}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={[
            'inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase font-tight',
            isChampion ? 'text-accent' : 'text-faint',
          ].join(' ')}
        >
          {isChampion && <TrophyIcon />}
          {formatRoundLabel(round, game.weekLabel)}
        </span>
        {game.gameDate && (
          <span className="font-mono text-[10px] text-faint tracking-[0.06em] tabular flex-shrink-0">
            {formatCardDate(game.gameDate)}
          </span>
        )}
      </div>
      <div>
        <PulScoreRow side={away} win={awayWin} lose={homeWin} />
        <div className="h-px bg-hairline my-1" />
        <PulScoreRow side={home} win={homeWin} lose={awayWin} />
      </div>
    </Link>
  );
}

function PulScoreRow({
  side,
  win,
  lose,
}: {
  side: PulGame['away'];
  win: boolean;
  lose: boolean;
}) {
  const teamForLogo = {
    id: side.teamId,
    mascot: side.mascot ?? side.abbrev,
    logoUrl: side.logoUrl,
    name: side.mascot ?? side.abbrev,
    city: side.city ?? '',
    accentColor: null,
  };
  const label = [side.city, side.mascot].filter(Boolean).join(' ') || side.abbrev;
  return (
    <div className={['flex items-center justify-between py-1', lose ? 'opacity-60' : ''].join(' ')}>
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex rounded-full overflow-hidden flex-shrink-0">
          <PulTeamLogo team={teamForLogo} size={22} />
        </span>
        <span className={['font-tight tracking-[-0.01em] text-[13.5px] text-ink truncate', win ? 'font-bold' : 'font-medium'].join(' ')}>
          {label}
        </span>
      </div>
      <span className="flex items-center gap-2 flex-shrink-0 ml-3">
        {win && <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0" aria-hidden="true" />}
        <span className={['tabular leading-none font-tight tracking-[-0.03em] text-[19px]', win ? 'font-bold text-ink' : 'font-medium text-muted'].join(' ')}>
          {side.score ?? '–'}
        </span>
      </span>
    </div>
  );
}

/** 1/2/4-col responsive grid — matches GameGridSection/UfaTileGrid exactly so
 *  rows align across the "Recent results" section. */
export function PulRecentGrid({ games }: { games: { game: PulGame; round: RecentRound }[] }) {
  if (games.length === 0) return null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {games.map(({ game, round }) => (
        <PulRecentCard key={game.id} game={game} round={round} />
      ))}
    </div>
  );
}

// ─── WUL recent game card ─────────────────────────────────────────────────────

export function WulRecentCard({ game, round }: { game: WulGame; round: RecentRound }) {
  const { away, home } = game;
  const awayWin = away.score !== null && home.score !== null && away.score > home.score;
  const homeWin = away.score !== null && home.score !== null && home.score > away.score;
  const isChampion = round === 'final';

  const cardClass = [
    'group h-full bg-surface rounded-card px-4 py-3.5 flex flex-col gap-2.5 transition-shadow duration-150',
    isChampion ? 'shadow-card ring-1 ring-accent/40 hover:shadow-lift' : 'shadow-card hover:shadow-lift',
    'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
  ].join(' ');

  return (
    <Link href={`/wul/g/${wulGameHref(game.id)}`} className={cardClass}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={[
            'inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase font-tight',
            isChampion ? 'text-accent' : 'text-faint',
          ].join(' ')}
        >
          {isChampion && <TrophyIcon />}
          {formatRoundLabel(round, game.weekLabel)}
        </span>
        {game.gameDate && (
          <span className="font-mono text-[10px] text-faint tracking-[0.06em] tabular flex-shrink-0">
            {formatCardDate(game.gameDate)}
          </span>
        )}
      </div>
      <div>
        <WulScoreRow side={away} win={awayWin} lose={homeWin} />
        <div className="h-px bg-hairline my-1" />
        <WulScoreRow side={home} win={homeWin} lose={awayWin} />
      </div>
    </Link>
  );
}

function WulScoreRow({
  side,
  win,
  lose,
}: {
  side: WulGame['away'];
  win: boolean;
  lose: boolean;
}) {
  const teamForLogo: Pick<import('@/lib/wul/data').WulTeam, 'id' | 'abbr' | 'logoUrl' | 'accentColor'> = {
    id: side.teamId,
    abbr: side.abbrev,
    logoUrl: side.logoUrl,
    accentColor: side.accentColor,
  };
  const label = [side.city, side.mascot].filter(Boolean).join(' ') || side.abbrev;
  return (
    <div className={['flex items-center justify-between py-1', lose ? 'opacity-60' : ''].join(' ')}>
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex rounded-full overflow-hidden flex-shrink-0">
          <WulTeamLogo team={teamForLogo} size={22} />
        </span>
        <span className={['font-tight tracking-[-0.01em] text-[13.5px] text-ink truncate', win ? 'font-bold' : 'font-medium'].join(' ')}>
          {label}
        </span>
      </div>
      <span className="flex items-center gap-2 flex-shrink-0 ml-3">
        {win && <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0" aria-hidden="true" />}
        <span className={['tabular leading-none font-tight tracking-[-0.03em] text-[19px]', win ? 'font-bold text-ink' : 'font-medium text-muted'].join(' ')}>
          {side.score ?? '–'}
        </span>
      </span>
    </div>
  );
}

/** 1/2/4-col responsive grid — matches GameGridSection/UfaTileGrid exactly so
 *  rows align across the "Recent results" section. */
export function WulRecentGrid({ games }: { games: { game: WulGame; round: RecentRound }[] }) {
  if (games.length === 0) return null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {games.map(({ game, round }) => (
        <WulRecentCard key={game.id} game={game} round={round} />
      ))}
    </div>
  );
}

// ─── Shared helpers ───────────────────────────────────────────────────────────

function formatCardDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
