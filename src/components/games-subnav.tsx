'use client';

// Desktop (lg+) page-switcher for the Games sub-app — Scores · Schedule ·
// Teams · Players (and the Fantasy / WFDF variants). Lives INSIDE the top
// AppRail now, not in a separate bar underneath it. Two independent pieces,
// both rendered by app-rail.tsx's RailInner in different zones:
//   - GamesPageSwitcherPills — the pill <nav>, rendered in the rail's
//     absolutely-centered zone (true center, regardless of side-zone widths).
//   - GamesLeagueSlot — the league switcher, rendered in the rail's normal
//     right-hand flex zone, to the left of Account/hamburger (NOT centered).
// Both independently re-derive the same active-page/gating logic from
// usePathname (mirrors the existing pattern in mobile-bottom-nav.tsx, which
// also duplicates this gating rather than sharing state via context).
//
// Active detection + league query-string logic is UNCHANGED from the old
// below-rail GamesSubnav — only the rendering location and split into two
// pieces changed (no more h-56px bar div wrapping both).

import Link from 'next/link';
import { Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { SectionNav } from '@/components/section-nav';
import {
  DEFAULT_LEAGUE,
  buildLeagueQs,
  inferLeagueFromPath,
  parseDivisionParam,
  parseLeagueParam,
  parseLevelParam,
} from '@/lib/league';

// ─── Nav items (mirrors SidebarNav.NAV_ITEMS) ─────────────────────────────────

interface NavItem {
  label: string;
  href: string;
  match: string;
  aliases?: string[];
  /** Rendered greyed-out, non-navigable — a "coming soon" placeholder tab. */
  soon?: boolean;
}

// "Scores" replaces "The Games" for the horizontal tab treatment — shorter fits
// the bar better and matches the secondary-nav vocabulary (ESPN: "Scores").
const NAV_ITEMS: NavItem[] = [
  { label: 'Scores',   href: '/scores',   match: '/scores',   aliases: ['/g', '/usau/events'] },
  { label: 'Schedule', href: '/schedule', match: '/schedule' },
  { label: 'Teams',    href: '/teams',    match: '/teams',    aliases: ['/usau/teams'] },
  { label: 'Players',  href: '/players',  match: '/players' },
];

// Fantasy is its own sub-app with NO section nav at all (2026-09-07 IA
// rework): the hub (/fantasy) has no sub-nav — My Leagues/Mini Games/Start a
// League are just hub sections — and in-league nav (Team/Draft/Standings/
// Settings) is rendered by the league layout itself, not this bar. Fantasy
// paths fall through the same "no subnav" path as admin/settings/playbook
// below (isLeaguePage gate), they just need an explicit carve-out since
// /fantasy isn't in LEAGUE_PREFIXES.

// WFDF is event-scoped — its pages live under /wfdf/* with no ?league= param, so
// it gets its own secondary-nav items (Events/Teams/Players) and no league
// switcher, same treatment as the Fantasy sub-app.
//
// No Scores item: /wfdf/scores was a second event grid linking to the same
// /wfdf/events/[slug] detail pages, so it duplicated Events. Deleted 2026-08-05
// (same call as EUCS's Scores tab before it). A Worlds event is a fixed bracket,
// not a rolling fixture list — the event page carries results and schedule both.
const WFDF_NAV_ITEMS: NavItem[] = [
  { label: 'Events',  href: '/wfdf/events',  match: '/wfdf/events' },
  { label: 'Teams',   href: '/wfdf/teams',   match: '/wfdf/teams',   aliases: ['/wfdf/teams'] },
  { label: 'Players', href: '/wfdf/players', match: '/wfdf/players', aliases: ['/wfdf/players'] },
];

// EUCS — same event-scoped hub treatment as WFDF (pages under /euf/*, no
// ?league= param). "Clubs" is EUF's Teams: the euf_teams rows are per-event, so
// /euf/clubs merges them by (name, division) into the league-wide entity.
// Players likewise merge by name.
//
// No Scores or Schedule item — both duplicated Events. /euf/schedule showed one
// event's games grouped by day, which /euf/events/[slug] already does (grouped
// by round, day-split within each). Deleted 2026-08-05.
const EUF_NAV_ITEMS: NavItem[] = [
  { label: 'Events',   href: '/euf/events',   match: '/euf/events' },
  { label: 'Teams',    href: '/euf/clubs',    match: '/euf/clubs',   aliases: ['/euf/clubs', '/euf/teams'] },
  { label: 'Players',  href: '/euf/players',  match: '/euf/players', aliases: ['/euf/players'] },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.match === '/') return pathname === '/';
  const matches = (prefix: string) =>
    pathname === prefix || pathname.startsWith(`${prefix}/`);
  if (matches(item.match)) return true;
  return item.aliases?.some(matches) ?? false;
}

// ─── Shared resolved-tab source (reused by the desktop pills + SectionNav) ────
// One place computes "which section-tab set applies here, with resolved hrefs +
// active flags" from pathname + league qs, so the desktop pill nav and the new
// Strava-style SectionNav render identical nav data in two visual treatments.

export interface ResolvedSectionTab {
  label: string;
  /** Final href with the ?league= qs applied where relevant. '#' for soon tabs. */
  href: string;
  active: boolean;
  soon?: boolean;
}

/**
 * Resolve the section-nav tabs for the current route, or null when the current
 * page has no section nav (admin, settings, playbook internals, home, etc.).
 * Must be called under a Suspense boundary (uses useSearchParams).
 */
export function useSectionTabs(): { tabs: ResolvedSectionTab[]; ariaLabel: string } | null {
  const pathname = usePathname() ?? '/';
  const searchParams = useSearchParams();

  // Fantasy has no section nav (hub sections aren't tabs; in-league nav is
  // its own layout-owned component) — never falls into isLeaguePage below.
  const isFantasy = pathname === '/fantasy' || pathname.startsWith('/fantasy/');
  if (isFantasy) return null;

  const isWfdf = pathname === '/wfdf' || pathname.startsWith('/wfdf/');
  const isEuf = pathname === '/euf' || pathname.startsWith('/euf/');
  if (!isLeaguePage(pathname)) return null;

  const activeLeague = searchParams.get('league')
    ? parseLeagueParam(searchParams.get('league'))
    : (inferLeagueFromPath(pathname) ?? DEFAULT_LEAGUE);
  const activeDivision = parseDivisionParam(searchParams.get('div'));
  const activeLevel = parseLevelParam(searchParams.get('level'));
  const leagueQs = buildLeagueQs(activeLeague, activeDivision, activeLevel);

  const noQs = isWfdf || isEuf;
  const items = isWfdf ? WFDF_NAV_ITEMS : isEuf ? EUF_NAV_ITEMS : NAV_ITEMS;

  const tabs: ResolvedSectionTab[] = items.map((item) => ({
    label: item.label,
    href: item.soon ? '#' : noQs ? item.href : `${item.href}${leagueQs}`,
    active: item.soon ? false : isActive(pathname, item),
    soon: item.soon,
  }));

  return {
    tabs,
    ariaLabel: isWfdf ? 'WFDF pages' : isEuf ? 'EUCS pages' : 'Games pages',
  };
}

// Route prefixes that ARE league pages — the only ones that get the
// Scores/Schedule/Teams/Players secondary nav. Everything else (admin,
// settings, playbook, 12-0, home, reset-password, etc.) gets NO subnav.
const LEAGUE_PREFIXES = [
  '/scores',
  '/schedule',
  '/teams',
  '/players',
  '/g', // UFA game detail
  '/usau', // usau events/teams
  '/wul',
  '/pul',
  '/wfdf', // WFDF Worlds — event-scoped hub
  '/euf',  // EUCS — event-scoped hub
];

function isLeaguePage(pathname: string): boolean {
  // /usau itself is the division picker: the tabs only apply once a division
  // is chosen (they'd otherwise point at Club, or at UFA by path inference).
  if (pathname === '/usau') return false;
  return LEAGUE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// ─── Pill nav (centered zone) — needs hooks, wrapped in Suspense by parent ────

function GamesPageSwitcherPillsInner() {
  const pathname = usePathname() ?? '/';
  const searchParams = useSearchParams();

  // Fantasy sub-app: no section nav at all now — hub sections aren't tabs,
  // in-league nav is its own layout-owned component.
  const isFantasy = pathname === '/fantasy' || pathname.startsWith('/fantasy/');
  if (isFantasy) return null;

  // WFDF: event-scoped hub — own secondary nav, no ?league= qs, no switcher.
  const isWfdf = pathname === '/wfdf' || pathname.startsWith('/wfdf/');
  const isEuf = pathname === '/euf' || pathname.startsWith('/euf/');

  // The page switcher belongs ONLY to league pages. On everything else
  // (admin, settings, playbook, 12-0, home, …) render nothing — no stray
  // league tabs where they don't apply.
  if (!isLeaguePage(pathname)) return null;

  // Preserve active league + division across sub-page navigations — same
  // logic as SidebarNav. (Not used on WFDF/EUCS pages, which carry no qs.)
  const activeLeague = searchParams.get('league')
    ? parseLeagueParam(searchParams.get('league'))
    : (inferLeagueFromPath(pathname) ?? DEFAULT_LEAGUE);
  const activeDivision = parseDivisionParam(searchParams.get('div'));
  const activeLevel = parseLevelParam(searchParams.get('level'));
  const leagueQs = buildLeagueQs(activeLeague, activeDivision, activeLevel);

  // Sub-app pages (WFDF, EUCS) carry no league query string; standard
  // league pages get the ?league= qs on every link.
  const noQs = isWfdf || isEuf;
  const items = isWfdf ? WFDF_NAV_ITEMS : isEuf ? EUF_NAV_ITEMS : NAV_ITEMS;

  return (
    <nav
      className="flex items-center gap-0.5 bg-ink/5 rounded-full p-0.5"
      aria-label={isWfdf ? 'WFDF pages' : isEuf ? 'EUCS pages' : 'Games pages'}
    >
      {items.map((item) => {
        // "Coming soon" placeholder — greyed out, non-navigable.
        if (item.soon) {
          return (
            <span
              key={item.label}
              aria-disabled="true"
              className={[
                'relative inline-flex items-center gap-1.5 h-7 px-3 rounded-full',
                'text-[10.5px] font-bold tracking-[0.08em] uppercase',
                'text-faint cursor-not-allowed select-none',
              ].join(' ')}
            >
              {item.label}
              <span className="text-[8px] tracking-[0.12em] text-faint/80 normal-case font-bold">
                Soon
              </span>
            </span>
          );
        }

        const active = isActive(pathname, item);
        // WFDF/EUCS links carry no league query string.
        const href = noQs ? item.href : `${item.href}${leagueQs}`;
        return (
          <Link
            key={item.href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={[
              'relative inline-flex items-center h-7 px-3 rounded-full',
              'text-[10.5px] font-bold tracking-[0.08em] uppercase',
              'transition-colors duration-150 no-underline whitespace-nowrap',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              active
                ? 'bg-ink text-bg'
                : 'text-muted hover:text-ink',
            ].join(' ')}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Desktop page-switcher pills (Scores/Schedule/Teams/Players, or the Fantasy/
 * WFDF equivalents) — rendered in AppRail's absolutely-centered zone on
 * Games/Fantasy/WFDF pages. Renders nothing on pages where the switcher
 * doesn't apply (isLeaguePage gate above). Does NOT include the league
 * switcher slot — that renders separately via GamesLeagueSlot, in the rail's
 * right-hand zone (next to Account), per the centered-pills / right-aligned
 * league-slot layout.
 */
export function GamesPageSwitcherPills() {
  return (
    <Suspense fallback={null}>
      <GamesPageSwitcherPillsInner />
    </Suspense>
  );
}

// ─── SectionNav (second nav) — route-mode, fed by useSectionTabs ─────────────
// Phase 1: rendered on MOBILE only (the shell gates it with lg:hidden). Renders
// nothing on pages with no section nav.

function SectionNavForRouteInner({ className }: { className?: string }) {
  const resolved = useSectionTabs();
  if (!resolved) return null;
  return <SectionNav tabs={resolved.tabs} ariaLabel={resolved.ariaLabel} className={className} />;
}

/**
 * The section second-nav for the current route (Scores/Schedule/Teams/Players,
 * or the Fantasy/WFDF sets), rendered as Strava-style underline tabs. Renders
 * nothing where no section nav applies. `className` lets the shell gate the
 * breakpoint (e.g. `lg:hidden` for the Phase-1 mobile treatment).
 */
export function SectionNavForRoute({ className }: { className?: string } = {}) {
  return (
    <Suspense fallback={null}>
      <SectionNavForRouteInner className={className} />
    </Suspense>
  );
}

// ─── League slot (right zone) — needs hooks, wrapped in Suspense by parent ───

interface GamesLeagueSlotInnerProps {
  leagueSlot: React.ReactNode;
}

function GamesLeagueSlotInner({ leagueSlot }: GamesLeagueSlotInnerProps) {
  const pathname = usePathname() ?? '/';

  const isFantasy = pathname === '/fantasy' || pathname.startsWith('/fantasy/');
  const isWfdf = pathname === '/wfdf' || pathname.startsWith('/wfdf/');
  const isEuf = pathname === '/euf' || pathname.startsWith('/euf/');

  // Same gate as the pills: only league pages (not Fantasy/WFDF, not admin/
  // settings/playbook/etc.) show a league slot at all.
  if (!isLeaguePage(pathname) || isFantasy || isWfdf || isEuf) return null;
  if (!leagueSlot) return null;

  return <div className="flex items-center">{leagueSlot}</div>;
}

interface GamesLeagueSlotProps {
  /**
   * The resolved league control from AppShell — the topNavSlot override
   * (e.g. an empty span to hide the switcher on /players/[id]), or null on
   * standard league pages.
   */
  leagueSlot: React.ReactNode;
}

/**
 * Right-hand league switcher slot, rendered in AppRail next to Account (NOT
 * part of the centered pill group) — hidden on Fantasy + WFDF pages (not part
 * of the ?league= switching system) and on non-league pages.
 */
export function GamesLeagueSlot({ leagueSlot }: GamesLeagueSlotProps) {
  return (
    <Suspense fallback={null}>
      <GamesLeagueSlotInner leagueSlot={leagueSlot} />
    </Suspense>
  );
}
