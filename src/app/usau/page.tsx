// /usau — USAU division picker. The USAU league row (/leagues, home "Every
// league" strip) drills down here first; each division opens its Scores page,
// and the Scores/Schedule/Teams/Players tabs carry the ?level= from there.
// "Division" is the code's competition LEVEL (Club, College D-I, …), not the
// gender division.
//
// Fully static like /leagues: no DB reads, no searchParams.

import type { Metadata } from 'next';
import { PageShell } from '@/components/page-shell';
import { LeaguesDirectory } from '@/components/leagues/leagues-directory';
import type { LeagueRow } from '@/components/home/leagues-strip';
import { buildLeagueQs, levelLabel, USAU_LEVELS, type UsauLevel } from '@/lib/league';

export const metadata: Metadata = {
  title: 'USAU · The Layout',
  description: 'USA Ultimate Club, College and Masters: scores, schedules, teams and players.',
};

const LEVEL_MONOGRAM: Record<UsauLevel, string> = {
  CLUB: 'CLUB',
  COLLEGE_D1: 'D-I',
  COLLEGE_D3: 'D-III',
  MASTERS: 'M',
  GRAND_MASTERS: 'GM',
  GREAT_GRAND_MASTERS: 'GGM',
};

const DIVISION_ROWS: LeagueRow[] = USAU_LEVELS.map((level) => ({
  id: level,
  label: levelLabel(level),
  abbr: LEVEL_MONOGRAM[level],
  href: `/scores${buildLeagueQs('usau', null, level)}`,
}));

export default function UsauDivisionsPage() {
  return (
    <PageShell
      eyebrow="USA Ultimate"
      title="USAU"
      breadcrumbs={[
        { label: 'Home', href: '/' },
        { label: 'Leagues', href: '/leagues' },
        { label: 'USAU' },
      ]}
    >
      <h2 className="m-0 mb-3 text-[10.5px] font-bold tracking-[0.18em] uppercase text-muted font-sans">
        Choose a division
      </h2>
      <LeaguesDirectory rows={DIVISION_ROWS} />
    </PageShell>
  );
}
