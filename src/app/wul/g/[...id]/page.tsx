// /wul/g/[...id] — WUL game detail page.
//
// WUL game IDs contain forward slashes (e.g. "2026/2026-06-14/SD-vs-SEA"),
// which means a plain [id] segment would only capture the first part. We use
// a catch-all route [...id] and re-join the segments with '/' to reconstruct
// the full game id before passing it to getWulGame().
//
// URL encoding: Next.js automatically decodes each catch-all segment, so we
// don't need a manual decodeURIComponent here — the segments array already
// contains the decoded parts. We join them with '/' to form the full id.

import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getWulGame, getWulGameBoxscore } from '@/lib/wul/data';
import { getWulSpotlight } from '@/lib/wul/spotlight';
import { WulGameDetail } from '@/components/wul/wul-game-detail';

export const revalidate = 300; // 5 min — scores refresh frequently during season

// SSG mode with on-demand paths — see /players/[id]. Catch-all route, so the
// param is string[]. Without this export the revalidate above never engages.
export function generateStaticParams(): { id: string[] }[] {
  return [];
}

interface Props {
  params: { id: string[] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = params.id.join('/');
  const game = await getWulGame(id).catch(() => null);
  if (!game) return { title: 'Game not found · The Layout' };

  const away = game.away;
  const home = game.home;
  const awayName = [away.city, away.mascot].filter(Boolean).join(' ') || away.abbrev;
  const homeName = [home.city, home.mascot].filter(Boolean).join(' ') || home.abbrev;

  const statusLabel = game.status === 'final' ? 'Final' : 'Upcoming';
  const scoreLabel =
    game.status === 'final' && away.score != null && home.score != null
      ? ` · ${away.score}–${home.score}`
      : '';

  return {
    title: `${awayName} vs ${homeName}${scoreLabel} · WUL · The Layout`,
    description: `${statusLabel}: ${awayName} vs ${homeName}. WUL ${game.season} game detail, box score, and stats.`,
  };
}

export default async function WulGamePage({ params }: Props) {
  const id = params.id.join('/');

  // undefined = lookup failed, null = no such id.
  const game = await getWulGame(id).catch(() => undefined);
  if (game === null) {
    // 2026-11-27: 63 games were re-keyed from alphabetical to real away/home.
    // Old links (cached player profiles, search indexes) carry the sides
    // swapped; send them to the game's current id.
    const swapped = id.replace(/^(\d{4}\/\d{4}-\d{2}-\d{2}\/)([A-Z]+)-vs-([A-Z]+)$/, '$1$3-vs-$2');
    if (swapped !== id && (await getWulGame(swapped).catch(() => null))) permanentRedirect(`/wul/g/${swapped}`);
  }
  if (!game) notFound();

  const boxscore = await getWulGameBoxscore(game).catch(() => ({ away: [], home: [] }));
  const spotlight = await getWulSpotlight(game, boxscore).catch(() => ({ away: null, home: null }));

  return <WulGameDetail game={game} boxscore={boxscore} spotlight={spotlight} />;
}
