'use client';

// USAU rankings division toggle — interactive tab strip + the top 16 teams in
// the active division (top 4 as large podium tiles, the rest compact). Each cell is a compact tile: mono
// rank (accent for top 3), team logo, bold truncated name, and rating/record
// as small mono text — sized to sit 4-across, matching the width of the UFA
// division cards directly above this card on the home page.
// Receives all 5 divisions' pre-fetched data from the server component
// parent (rankings-card.tsx); no data fetching here.

import { useState } from 'react';
import Link from 'next/link';
import type { UsauDivisionData } from '@/components/home/rankings-card';
import { UsauTeamLogo } from '@/components/usau/usau-team-logo';

interface RankingsDivisionToggleProps {
  divisions: UsauDivisionData[];
}

export function RankingsDivisionToggle({ divisions }: RankingsDivisionToggleProps) {
  const [activeDivKey, setActiveDivKey] = useState(divisions[0]?.key ?? '');

  const active = divisions.find((d) => d.key === activeDivKey) ?? divisions[0];

  if (!active) return null;

  return (
    <div className="flex flex-col">
      {/* Tab strip — pill segmented control. All 5 pills fit one row on mobile
          via tighter padding/size below sm, scaling up on larger screens. */}
      <div className="flex flex-nowrap sm:flex-wrap gap-0.5 sm:gap-1.5 mb-3.5" role="tablist" aria-label="USAU divisions">
        {divisions.map((div) => {
          const isActive = div.key === activeDivKey;
          return (
            <button
              key={div.key}
              role="tab"
              aria-selected={isActive}
              aria-controls={`usau-panel-${div.key}`}
              onClick={() => setActiveDivKey(div.key)}
              className={[
                'flex-1 sm:flex-none px-1.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full font-tight text-[11px] sm:text-[12px] font-bold whitespace-nowrap transition-colors cursor-pointer text-center',
                isActive ? 'bg-ink text-bg' : 'bg-[rgb(var(--ink)/0.05)] text-muted hover:text-ink',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              ].join(' ')}
            >
              {/* Ultra-compact label on phones, roomier on ≥sm. */}
              <span className="sm:hidden">{div.tinyLabel}</span>
              <span className="hidden sm:inline">{div.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {active.caption && (
        <span className="font-mono text-[10.5px] text-faint tracking-[0.06em] mb-3">{active.caption}</span>
      )}

      {/* Power-rankings layout: the top 4 get a big "podium" row (ESPN-style
          large rank numerals, #1 inverted), the other 12 sit 4-across below
          (3 even rows on desktop, 4 on tablet, 6 on phone). */}
      <div id={`usau-panel-${active.key}`} role="tabpanel" aria-label={active.label} className="flex flex-col gap-3">
        {active.teams.length === 0 ? (
          <span className="font-mono text-[11px] text-faint py-4">No rankings available.</span>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {active.teams.slice(0, 4).map((team) => (
                <RankTile key={team.rank} team={team} division={active} big />
              ))}
            </div>
            {active.teams.length > 4 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {active.teams.slice(4).map((team) => (
                  <RankTile key={team.rank} team={team} division={active} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

type RankTeam = UsauDivisionData['teams'][number];

function RankTile({ team, division, big = false }: { team: RankTeam; division: UsauDivisionData; big?: boolean }) {
  // Final standings show the season finish where the poll shows W-L.
  const record = team.finish ?? (team.wins != null && team.losses != null ? `${team.wins}-${team.losses}` : null);
  const rating = team.rating != null ? team.rating.toFixed(0) : null;
  const rankLabel = String(team.rank).padStart(2, '0');
  const first = big && team.rank === 1;

  const inner = big ? (
    <>
      {/* Oversized rank numeral bleeding off the tile's top-right corner. */}
      <span
        aria-hidden="true"
        className={[
          'absolute top-0 right-3 font-display italic font-bold text-[64px] sm:text-[84px] leading-none tabular pointer-events-none',
          first ? 'text-accent' : 'text-ink/[0.08]',
        ].join(' ')}
      >
        {rankLabel}
      </span>
      <span className="self-start inline-flex rounded-full overflow-hidden flex-shrink-0 bg-white relative">
        <UsauTeamLogo
          name={team.name}
          genderDivision={division.genderDivision}
          competitionLevel={division.competitionLevel}
          size={44}
        />
      </span>
      <div className="relative min-w-0 mt-auto">
        <span className={`font-mono text-[10px] font-bold tracking-[0.14em] text-accent`}>
          NO. {team.rank}
        </span>
        <div className="font-display italic font-bold text-[20px] sm:text-[24px] leading-[0.95] tracking-[-0.02em] truncate pr-[0.1em]">
          {team.name}
        </div>
        <div className="flex items-center justify-between gap-2 mt-1.5">
          {rating && <span className="font-display italic font-bold text-[18px] tabular">{rating}</span>}
          {record && (
            <span className={`font-mono text-[10.5px] tabular truncate min-w-0 ${first ? 'text-bg/70' : 'text-muted'}`}>
              {record}
            </span>
          )}
        </div>
      </div>
    </>
  ) : (
    <>
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-display italic font-bold text-[18px] leading-none tabular flex-shrink-0 text-faint w-[24px]">
          {rankLabel}
        </span>
        <span className="inline-flex rounded-full overflow-hidden flex-shrink-0">
          <UsauTeamLogo
            name={team.name}
            genderDivision={division.genderDivision}
            competitionLevel={division.competitionLevel}
            size={24}
          />
        </span>
        <span className="font-sans font-bold text-[13px] text-ink truncate min-w-0">{team.name}</span>
      </div>
      {(rating || record) && (
        <div className="flex items-center justify-between gap-2 pl-[32px]">
          {rating && <span className="font-display italic font-bold text-[14px] text-ink tabular">{rating}</span>}
          {record && <span className="font-mono text-[10.5px] text-muted tabular truncate min-w-0">{record}</span>}
        </div>
      )}
    </>
  );

  const tileClass = big
    ? [
        'relative overflow-hidden flex flex-col gap-3 rounded-card p-4 sm:p-5 min-h-[150px] sm:min-h-[172px] transition-shadow duration-150',
        first ? 'bg-ink text-bg' : 'bg-bg text-ink',
      ].join(' ')
    : 'flex flex-col gap-2 rounded-card-sm border border-border bg-surface p-3 transition-colors duration-150';

  // Ranked teams we couldn't match to a usau_teams row (team.id null) still
  // appear, as a static tile, since there's no team page to point at.
  if (!team.id) return <div className={tileClass}>{inner}</div>;
  return (
    <Link
      href={`/usau/teams/${team.id}`}
      className={[
        tileClass,
        big ? 'hover:shadow-lift' : 'hover:border-accent hover:bg-accent/[0.03]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
      ].join(' ')}
    >
      {inner}
    </Link>
  );
}
