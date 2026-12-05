'use client';

// /scores body — today's slate inside the unified AppShell.
// One layout regardless of theme; CSS variables handle the light/dark swap.
// The league switcher lives in the AppShell's top bar and is now controlled
// from here so changing leagues swaps the content (UFA games ↔ USAU events).

import { Suspense, useCallback, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { gameUiState, sortForFeed } from '@/lib/ufa/format';
import { useLiveGames } from '@/lib/use-live-games';
import type { UfaGame } from '@/lib/ufa/types';
import type { Today } from '@/lib/today';
import { GameCard } from '@/components/game-card';
import { FeedHero } from '@/components/feed-hero';
import { AppShell } from '@/components/page-shell';
import { UsauMajorGrid } from '@/components/home/multi-league-grid-section';
import type { UsauSeriesStageEvents, UsauTournamentPage } from '@/lib/usau/data';
import { useLeague } from '@/lib/use-league';
import { buildLeagueQs, levelLabel, type UsauLevel } from '@/lib/league';
import { UsauLevelSelect } from '@/components/usau/usau-level-select';
import { UsauFlightSelect } from '@/components/usau/usau-flight-select';
import { UsauSeasonSelect } from '@/components/usau/usau-season-select';
import { UsauFilterButton, UsauFilterRow } from '@/components/usau/usau-filter-button';
import { UsauSeriesStageList } from '@/components/usau/usau-series-cards';
import { Breadcrumbs } from '@/components/breadcrumbs';

interface FeedPageProps {
  games: UfaGame[];
  today: Today;
  /** One page of the USAU results feed (pre-filtered + paged server-side). */
  usauPage: UsauTournamentPage;
  /** Active USAU competition level (cards are pre-filtered server-side). */
  usauLevel: UsauLevel;
  /** One series stage's merged tournaments (?series=), shown instead of the feed. */
  usauSeries: UsauSeriesStageEvents | null;
  /** Eastern date the server rendered with — series rows key their status on it. */
  usauToday: string;
}

// Suspense wraps the useLeague() call so Next 14 can statically
// prerender /scores without bailing the whole tree to CSR.
export function FeedPage(props: FeedPageProps) {
  return (
    <Suspense fallback={null}>
      <FeedPageInner {...props} />
    </Suspense>
  );
}

function FeedPageInner({ games: initialGames, today, usauPage, usauLevel, usauSeries, usauToday }: FeedPageProps) {
  // League state lives in ?league= — see lib/use-league.ts. We don't pass
  // a topNavSlot so AppShell's default renders: pill tabs on desktop, a
  // dropdown on mobile. Both write to the same useLeague() state via the
  // URL so changing it anywhere updates this component on next render.
  const [league] = useLeague();
  // Live score polling — UFA only (the one league with in-play data). Re-sort
  // after each poll so a game flipping Upcoming→Live→Final moves sections.
  const polled = useLiveGames(initialGames, 'games?current=true', league === 'ufa');
  const games = useMemo(() => sortForFeed(polled), [polled]);
  const counts = gameCounts(games);

  return (
    <AppShell>
      <div className="px-5 pt-4 pb-12 lg:px-14 lg:pt-8 lg:pb-14 lg:max-w-[1080px] lg:mx-auto">
        {league === 'ufa' ? (
          <UfaFeed games={games} today={today} counts={counts} />
        ) : league === 'usau' ? (
          <UsauFeed page={usauPage} level={usauLevel} series={usauSeries} today={usauToday} />
        ) : league === 'pul' ? (
          <PulComingSoon page="scores" />
        ) : null}
      </div>
    </AppShell>
  );
}

function UfaFeed({
  games,
  today,
  counts,
}: {
  games: UfaGame[];
  today: Today;
  counts: GameCounts;
}) {
  return (
    <>
      <div className="flex justify-between items-end mb-5 lg:mb-7 gap-6">
        <FeedHero counts={counts} today={today} desktop />
        <LiveBadge counts={counts} />
      </div>

      <div className="flex items-center gap-2 mb-5 lg:mb-7">
        <span className="text-[10.5px] font-bold tracking-[0.18em] uppercase text-muted font-sans">
          {badgeText(counts)}
        </span>
      </div>

      {games.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-3.5">
          {games.map((g) => (
            <GameCard key={g.gameID} game={g} />
          ))}
        </div>
      ) : (
        <EmptyState />
      )}
    </>
  );
}

// USAU scores landing: recent (last ~2 weekends) FLAGSHIP tournaments as cards,
// each showing per-division champions. Clicking a card opens the full event
// detail (games/pools/bracket) at /usau/events/[slug]. This "results overview"
// replaced the old single-auto-picked-tournament view so we can show winners
// across every division without choosing just one event.
function UsauFeed({
  page,
  level,
  series,
  today,
}: {
  page: UsauTournamentPage;
  level: UsauLevel;
  series: UsauSeriesStageEvents | null;
  today: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const cards = page.cards;

  // Non-default filters, for the Filters badge. `flight` is absent when "all
  // flights", `season` absent when latest — anything else counts as applied.
  // The level is the division chosen on /usau, not a filter: it neither counts
  // nor clears (Clear on College D-I used to bounce to Club).
  const usauFilterCount =
    (searchParams.get('flight') ? 1 : 0) +
    (searchParams.get('season') ? 1 : 0);

  const clearUsauFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('flight');
    params.delete('season');
    params.delete('page');
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
  }, [router, pathname, searchParams]);

  // Prev/Next hrefs preserve every other param; page is 1-based in the URL and
  // omitted at 1 to keep URLs clean.
  const pageHref = useCallback(
    (oneBased: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (oneBased <= 1) params.delete('page');
      else params.set('page', String(oneBased));
      const qs = params.toString();
      return `${pathname}${qs ? `?${qs}` : ''}`;
    },
    [pathname, searchParams],
  );

  // Carry the active level into the schedule links so the division context
  // survives the hop (buildLeagueQs omits the default CLUB for clean URLs;
  // league=usau is always non-default so the qs is never empty).
  const scheduleHref = `/schedule${buildLeagueQs('usau', null, level)}`;

  if (series) {
    return (
      <UsauSeriesStageList
        data={series}
        today={today}
        backHref={`/scores${buildLeagueQs('usau', null, level)}`}
        backLabel="All results"
        heading="h1"
      />
    );
  }
  return (
    <>
      {/* Stacked header: eyebrow row → title row → filters row. Each on its own
          line so nothing wraps awkwardly on mobile. (The "All tournaments" link
          was removed — the mega-menu already offers the full schedule.) */}
      {/* Back up to the division picker this page drills down from. */}
      <Breadcrumbs crumbs={[{ label: 'USAU', href: '/usau' }, { label: levelLabel(level) }]} />
      <div className="flex flex-col gap-3 mb-5 lg:mb-7">
        <span className="text-[10.5px] font-bold tracking-[0.18em] uppercase text-accent font-sans whitespace-nowrap">
          USAU · {levelLabel(level)} · Recent Results
        </span>
        <h1 className="m-0 font-display italic font-bold text-[32px] lg:text-[40px] leading-[0.95] tracking-[-0.02em] text-ink">
          Recent Tournaments
        </h1>
        {/* Level + Flight live behind one "Filters" button rather than an
            inline row — the set is expected to grow, and a widening row of
            dropdowns wrapped on mobile and pushed the tournament grid down. */}
        <div className="flex items-center gap-2 flex-wrap">
          <UsauFilterButton activeCount={usauFilterCount} onClear={clearUsauFilters}>
            <UsauFilterRow label="Season">
              <UsauSeasonSelect />
            </UsauFilterRow>
            <UsauFilterRow label="Level">
              <UsauLevelSelect />
            </UsauFilterRow>
            {/* Flight filter — Triple Crown Tour tier, Club only. Same control the
                /schedule tab uses, so completed games can be filtered by flight too. */}
            {level === 'CLUB' && (
              <UsauFilterRow label="Flight">
                <UsauFlightSelect />
              </UsauFilterRow>
            )}
          </UsauFilterButton>
        </div>
      </div>

      {cards.length > 0 ? (
        <>
          <UsauMajorGrid majors={cards} fill />
          {page.pageCount > 1 && (
            <UsauPager page={page} pageHref={pageHref} />
          )}
        </>
      ) : (
        <div className="rounded-card-lg bg-surface shadow-card p-10 text-center">
          <p className="text-[14px] text-muted font-tight">
            No completed {levelLabel(level)} tournaments match these filters.
          </p>
          <Link
            href={scheduleHref}
            className="inline-flex items-center gap-1.5 mt-3 text-accent font-tight text-[13px] font-bold hover:opacity-80 transition-opacity"
          >
            Browse the schedule →
          </Link>
        </div>
      )}
    </>
  );
}

// Prev / "Page N of M" / count / Next — deliberately not numbered page buttons
// (Club alone has ~150+ pages of history). Mirrors mobile's Pager.
function UsauPager({
  page,
  pageHref,
}: {
  page: UsauTournamentPage;
  pageHref: (oneBased: number) => string;
}) {
  const current = page.page + 1; // 1-based for display/URLs
  const linkCls =
    'inline-flex items-center min-h-[40px] px-4 rounded-full text-[11px] font-bold tracking-[0.14em] uppercase font-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent';
  const enabledCls = 'bg-ink/5 text-ink hover:bg-ink/10 cursor-pointer';
  const disabledCls = 'bg-ink/5 text-faint';
  return (
    <nav aria-label="Tournament pages" className="mt-6 flex items-center justify-between gap-3">
      {current > 1 ? (
        <Link href={pageHref(current - 1)} scroll={false} className={`${linkCls} ${enabledCls}`}>
          ← Prev
        </Link>
      ) : (
        <span aria-disabled className={`${linkCls} ${disabledCls}`}>← Prev</span>
      )}
      <span className="text-[11px] font-bold tracking-[0.14em] uppercase text-muted font-tight text-center">
        Page {current} of {page.pageCount}
        <span className="hidden sm:inline text-faint font-medium normal-case tracking-normal">
          {' '}· {page.total} tournaments
        </span>
      </span>
      {current < page.pageCount ? (
        <Link href={pageHref(current + 1)} scroll={false} className={`${linkCls} ${enabledCls}`}>
          Next →
        </Link>
      ) : (
        <span aria-disabled className={`${linkCls} ${disabledCls}`}>Next →</span>
      )}
    </nav>
  );
}

export interface GameCounts {
  total: number;
  live: number;
  upcoming: number;
  final: number;
}

function gameCounts(games: UfaGame[]): GameCounts {
  let live = 0, upcoming = 0, final = 0;
  for (const g of games) {
    const s = gameUiState(g);
    if (s.isLive) live++;
    else if (s.isFinal) final++;
    else upcoming++;
  }
  return { total: games.length, live, upcoming, final };
}

function badgeText(c: GameCounts): string {
  if (c.live > 0) return `Live · ${c.live}`;
  if (c.total > 0) return `Today · ${c.total}`;
  return 'No games today';
}

function LiveBadge({ counts }: { counts: GameCounts }) {
  // Live indicator only — the "N upcoming" tag was removed (it read as noise,
  // e.g. "0 UPCOMING"). The live dot stays because it's a meaningful signal.
  if (counts.live > 0) {
    return (
      <div className="flex items-center gap-2 flex-shrink-0 pb-1">
        <span className="w-[7px] h-[7px] rounded-full bg-live flex-shrink-0" aria-hidden="true" />
        <span className="text-[11px] font-bold tracking-[0.18em] uppercase text-live font-tight">
          {counts.live} live
        </span>
      </div>
    );
  }
  return null;
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center bg-surface rounded-card-lg shadow-card">
      <div className="text-[14px] font-semibold uppercase tracking-[0.18em] text-muted mb-2">
        No games today
      </div>
      <div className="text-[13px] text-faint max-w-sm">
        The UFA isn&rsquo;t showing anything on the slate right now.
        Check back during the regular season (April&ndash;August).
      </div>
    </div>
  );
}

function PulComingSoon({ page }: { page: 'scores' | 'schedule' }) {
  const label = page === 'scores' ? 'game scores' : 'schedule';
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="text-[10.5px] font-bold tracking-[0.18em] uppercase text-accent font-sans mb-3">
        PUL · Premier Ultimate League
      </div>
      <div className="text-[18px] font-bold font-tight text-ink mb-2 leading-tight">
        {page === 'scores' ? 'Game scores coming soon' : 'Schedule coming soon'}
      </div>
      <div className="text-[13px] text-muted font-tight max-w-[480px] leading-relaxed">
        PUL {label} aren&rsquo;t available yet. Player and team stats are available now under{' '}
        <Link href="/teams?league=pul" className="text-ink underline underline-offset-2 hover:text-accent transition-colors">
          Teams
        </Link>{' '}
        and{' '}
        <Link href="/players?league=pul" className="text-ink underline underline-offset-2 hover:text-accent transition-colors">
          Players
        </Link>.
      </div>
    </div>
  );
}
