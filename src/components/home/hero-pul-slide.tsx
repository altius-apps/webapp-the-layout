// PUL hero slide — GameSlide layout (per Home v2 design spec), matching
// HeroGameCard/HeroWulSlide: dark #0E1622 base, two team-color radial glows,
// chalk field lines, top row eyebrow+status, center grid team columns, bottom
// row meta blocks + CTA.
// CTA links to /pul/g/{encoded id}. Server component — no 'use client' needed.

import Link from 'next/link';
import type { PulGame } from '@/lib/pul/data';
import { PulTeamLogo } from '@/components/pul-team-logo';
import { HeroFieldLines, HeroGlows, HeroTeamBars } from './field-diagram';

const BASE = '#0E1622';
const TEXT = '#FFFFFF';
const TEXT_MUTED = 'rgba(255,255,255,0.65)';
const PUL_ACCENT = '#1EC98B';

interface HeroPulSlideProps {
  game: PulGame;
  /** Overrides the state-derived "PUL · Up next" / "PUL · Final" eyebrow —
   *  a starred game reads "★ Starred · PUL". */
  eyebrow?: string;
}

export function HeroPulSlide({ game, eyebrow }: HeroPulSlideProps) {
  const isFinal = game.status === 'final';
  const href = `/pul/g/${pulGameHref(game.id)}`;
  const dateStr = game.gameDate ? formatDate(game.gameDate) : null;

  const awayGlow = game.away.accentColor ?? PUL_ACCENT;
  const homeGlow = game.home.accentColor ?? PUL_ACCENT;

  const awayWins =
    isFinal && game.away.score !== null && game.home.score !== null && game.away.score > game.home.score;
  const homeWins =
    isFinal && game.away.score !== null && game.home.score !== null && game.home.score > game.away.score;

  const eyebrowLabel = isFinal ? 'Final' : 'Up next';
  const whenLabel = !isFinal && dateStr ? dateStr.toUpperCase() : null;
  const statusLine = isFinal ? 'FINAL' : 'UPCOMING';

  const awayTeamForLogo = {
    id: game.away.teamId,
    name: [game.away.city, game.away.mascot].filter(Boolean).join(' ') || game.away.abbrev,
    city: game.away.city ?? '',
    mascot: game.away.mascot ?? game.away.abbrev,
    logoUrl: game.away.logoUrl,
    accentColor: game.away.accentColor,
  };
  const homeTeamForLogo = {
    id: game.home.teamId,
    name: [game.home.city, game.home.mascot].filter(Boolean).join(' ') || game.home.abbrev,
    city: game.home.city ?? '',
    mascot: game.home.mascot ?? game.home.abbrev,
    logoUrl: game.home.logoUrl,
    accentColor: game.home.accentColor,
  };

  return (
    <article
      className="relative h-full overflow-hidden px-5 sm:px-10 pt-[26px] sm:pt-[34px] pb-10 sm:pb-14 box-border flex flex-col justify-between"
      style={{ background: BASE, color: TEXT }}
    >
      <HeroGlows id={`pul-${game.id}`} awayColor={awayGlow} homeColor={homeGlow} />
      <HeroTeamBars awayColor={awayGlow} homeColor={homeGlow} />
      <HeroFieldLines color="rgba(255,255,255,0.05)" accent={PUL_ACCENT} />

      <div className="relative flex-1 flex flex-col justify-between gap-4">
        {/* Top row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="inline-flex items-center gap-1.5 font-sans text-[10.5px] font-bold tracking-[0.12em] uppercase px-2.5 py-[5px] rounded-full flex-shrink-0"
              style={{ color: '#fff', background: PUL_ACCENT }}
            >
              {eyebrow ?? `◆ PUL · ${eyebrowLabel}`}
            </span>
            {whenLabel && (
              <span className="font-mono text-[12px] truncate" style={{ color: TEXT_MUTED }}>
                {whenLabel}
              </span>
            )}
          </div>
          <span
            className="font-sans text-[10.5px] font-bold tracking-[0.14em] uppercase px-2.5 py-[5px] rounded-full flex-shrink-0"
            style={{ color: TEXT_MUTED, background: 'rgba(255,255,255,0.1)' }}
          >
            {statusLine}
          </span>
        </div>

        {/* Center grid — extra horizontal padding beyond the card's own edge
            padding so team names never sit under the carousel's side-centered
            42px arrow buttons. */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5 px-0 sm:px-8 lg:px-12">
          <PulGameTeam
            team={awayTeamForLogo}
            abbrev={game.away.abbrev}
            score={game.away.score}
            winner={awayWins}
            loser={homeWins}
            isFinal={isFinal}
          />
          <div className="flex flex-col items-center gap-1.5 sm:gap-2">
            <span className="font-display italic font-bold text-[26px] sm:text-[38px] leading-none" style={{ color: 'rgba(255,255,255,0.5)' }}>
              VS
            </span>
            <span className="font-mono text-[10px] sm:text-[11px] font-bold tracking-[0.14em]" style={{ color: PUL_ACCENT }}>
              {game.weekLabel}
            </span>
          </div>
          <PulGameTeam
            team={homeTeamForLogo}
            abbrev={game.home.abbrev}
            score={game.home.score}
            winner={homeWins}
            loser={awayWins}
            isFinal={isFinal}
            align="right"
          />
        </div>

        {/* Bottom row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap gap-6 sm:gap-8">
            <DarkMeta label="League" value="PUL" />
            <DarkMeta label="Status" value={isFinal ? 'Final' : 'Upcoming'} />
            {game.location && <DarkMeta label="Venue" value={truncate(game.location, 22)} />}
          </div>
          <div className="flex gap-2.5">
            <CTA href={href}>{isFinal ? 'Box score' : 'Preview'} →</CTA>
          </div>
        </div>
      </div>
    </article>
  );
}

function PulGameTeam({
  team,
  abbrev,
  score,
  winner,
  loser,
  isFinal,
  align = 'left',
}: {
  team: { id: string; name: string; city: string; mascot: string; logoUrl: string | null; accentColor: string | null };
  abbrev: string;
  score: number | null;
  winner: boolean;
  loser: boolean;
  isFinal: boolean;
  align?: 'left' | 'right';
}) {
  const right = align === 'right';
  const label = [team.city, team.mascot].filter(Boolean).join(' ') || abbrev;
  return (
    <div
      className={`flex items-center gap-2.5 sm:gap-5 min-w-0 ${right ? 'flex-row-reverse text-right' : 'text-left'}`}
      style={{ opacity: loser ? 0.55 : 1 }}
    >
      <span className="inline-flex rounded-full overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.25)] flex-shrink-0 sm:hidden">
        <PulTeamLogo team={team} size={56} />
      </span>
      <span className="hidden sm:inline-flex rounded-full overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.25)] flex-shrink-0">
        <PulTeamLogo team={team} size={88} />
      </span>
      <div className="min-w-0">
        <div className="font-sans text-[11px] sm:text-[12px] font-bold tracking-[0.14em] uppercase truncate" style={{ color: TEXT_MUTED }}>
          {abbrev}
        </div>
        {isFinal && score !== null ? (
          <div
            className="font-display italic font-bold text-[32px] sm:text-[56px] leading-[0.9] tracking-[-0.03em] my-1 tabular"
            style={{ color: winner ? PUL_ACCENT : TEXT }}
          >
            {score}
          </div>
        ) : (
          <div className="font-display italic font-bold text-[24px] sm:text-[50px] leading-[0.9] tracking-[-0.03em] my-1 truncate pr-[0.14em] pb-[0.14em] -mb-[0.14em]">
            {label}
          </div>
        )}
        <span className="font-mono text-[11px] sm:text-[13px] font-medium truncate block" style={{ color: TEXT_MUTED }}>
          {isFinal ? label : ''}
        </span>
      </div>
    </div>
  );
}

function DarkMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.1em]" style={{ color: TEXT_MUTED }}>
        {label}
      </div>
      <div className="font-sans text-[12.5px] sm:text-[14px] font-semibold mt-[3px] truncate" style={{ color: TEXT }}>
        {value}
      </div>
    </div>
  );
}

function CTA({ children, href }: { children: React.ReactNode; href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-full font-sans text-[12px] sm:text-[13px] font-bold tracking-[0.01em] cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(30,201,139,0.5)] bg-white/[0.12] text-white border border-white/[0.28]"
    >
      {children}
    </Link>
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Build the href segments for a PUL game id like "2026/finals/PHL-vs-DC".
 *  /pul/g/[...id] is a catch-all — preserve slashes as real separators. */
function pulGameHref(id: string): string {
  return id.split('/').map(encodeURIComponent).join('/');
}
