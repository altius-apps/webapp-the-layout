// Scoreboard strip — the ESPN-style score bar under the top rail on home.
//
// One always-dark band (like the hero slides) holding every league's latest
// games side by side: league logo on a white disc leads each group, then one
// chip per game with both team logos, a team-color tick, and the score. The
// winner reads bright, the loser dims. Swipes horizontally on every width
// (snap per chip) instead of auto-scrolling, so nothing moves on its own.
//
// Server component: the data is shaped in lib/home/scoreboard.ts from what
// page.tsx already fetched.

import Link from 'next/link';
import { TeamLogo } from '@/components/team-logo';
import type { ScoreboardGroup, ScoreboardItem, ScoreboardSide } from '@/lib/home/scoreboard';

export function ScoreboardStrip({ groups }: { groups: ScoreboardGroup[] }) {
  const shown = groups.filter((g) => g.items.length > 0);
  if (shown.length === 0) return null;
  return (
    <section
      aria-label="Scoreboard"
      className="bg-[#0E0E0C] text-[#F4F2EB] border-b border-white/[0.06]"
    >
      <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory">
        {shown.map((group) => (
          <div key={group.league} className="flex flex-shrink-0">
            <Link
              href={group.href}
              className="relative snap-start flex flex-col items-center justify-center gap-1.5 w-[64px] lg:w-[72px] flex-shrink-0 bg-white/[0.04] hover:bg-white/[0.09] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
              aria-label={`${group.league} scores`}
            >
              <span className="w-8 h-8 rounded-full bg-white inline-flex items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={group.logo} alt="" className="w-[72%] h-[72%] object-contain" />
              </span>
              <span className="font-sans text-[9.5px] font-bold tracking-[0.14em]">{group.league}</span>
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: group.color }} />
            </Link>
            {group.items.map((item) => (
              <ScoreChip key={item.id} item={item} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function ScoreChip({ item }: { item: ScoreboardItem }) {
  const live = item.state === 'live';
  return (
    <Link
      href={item.href}
      className="snap-start group flex-shrink-0 w-[152px] lg:w-[172px] px-3 lg:px-3.5 py-2.5 border-l border-white/[0.08] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
    >
      <div className="flex items-center justify-between gap-2 mb-1.5 font-mono text-[9.5px] tracking-[0.1em] leading-none">
        <span className={`inline-flex items-center gap-1.5 font-bold ${live ? 'text-accent' : 'text-white/60'}`}>
          {live && <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse motion-reduce:animate-none" />}
          {item.label}
        </span>
        {item.tag && <span className="text-accent font-bold truncate">{item.tag}</span>}
      </div>
      <SideRow side={item.away} final={item.state === 'final'} />
      <SideRow side={item.home} final={item.state === 'final'} />
    </Link>
  );
}

function SideRow({ side, final }: { side: ScoreboardSide; final: boolean }) {
  const dim = final && !side.winner;
  return (
    <div className={`flex items-center gap-2 h-[24px] ${dim ? 'opacity-55' : ''}`}>
      <span className="w-[3px] h-[16px] rounded-full flex-shrink-0" style={{ background: side.color }} />
      <TeamLogo team={{ abbr: side.abbr, primary: side.color, accent: side.color, logo: side.logo }} size={20} />
      <span className="font-sans text-[12.5px] font-bold tracking-[0.02em] flex-1 truncate">{side.abbr}</span>
      {side.score !== null && (
        <span className={`font-display italic font-bold text-[17px] leading-none tabular ${side.winner ? 'text-white' : ''}`}>
          {side.score}
        </span>
      )}
      {side.winner && (
        <svg width="6" height="8" viewBox="0 0 6 8" aria-hidden="true" className="-ml-1 text-accent">
          <path d="M6 0L0 4l6 4z" fill="currentColor" />
        </svg>
      )}
    </div>
  );
}
