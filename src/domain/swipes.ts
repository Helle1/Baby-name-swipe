import type { BabyName, Match, Swipe } from './types'

export type SwipeMap = ReadonlyMap<number, Swipe>

/** Per name, the most recent change wins, so offline changes and other devices merge cleanly. */
export function mergeSwipes(local: SwipeMap, remote: readonly Swipe[]): Map<number, Swipe> {
  const merged = new Map(local)
  for (const swipe of remote) {
    const existing = merged.get(swipe.nameId)
    if (!existing || Date.parse(swipe.changedAt) > Date.parse(existing.changedAt)) merged.set(swipe.nameId, swipe)
  }
  return merged
}

export function isDecided(swipe: Swipe | undefined): boolean {
  return swipe != null && swipe.liked !== null
}

export function countDecided(names: readonly BabyName[], swipes: SwipeMap): number {
  return names.filter((name) => isDecided(swipes.get(name.id))).length
}

export interface RankedName {
  name: BabyName
  stars: number
  match: Match | null
}

export interface Results {
  /** Five stars from both. */
  sharedFavourites: RankedName[]
  /** Liked by both. */
  matches: RankedName[]
  /** Liked only by me, as far as I can know. */
  onlyMine: RankedName[]
}

/**
 * Sorted by my own stars only. Using the partner's stars for the order would
 * reveal them.
 */
export function rankResults(names: readonly BabyName[], swipes: SwipeMap, matches: readonly Match[]): Results {
  const matchByName = new Map(matches.map((match) => [match.nameId, match]))
  const liked = names
    .filter((name) => swipes.get(name.id)?.liked)
    .map((name) => ({ name, stars: swipes.get(name.id)?.stars ?? 0, match: matchByName.get(name.id) ?? null }))
    .sort((a, b) => b.stars - a.stars || a.name.name.localeCompare(b.name.name, 'de'))
  return {
    sharedFavourites: liked.filter((entry) => entry.match?.bothTop),
    matches: liked.filter((entry) => entry.match && !entry.match.bothTop),
    onlyMine: liked.filter((entry) => !entry.match),
  }
}

export type MatchNews = { nameId: number; kind: 'match' | 'favourite' }

/** Matches that were not there before, or have become a shared five-star name. */
export function findMatchNews(before: readonly Match[], after: readonly Match[]): MatchNews[] {
  const known = new Map(before.map((match) => [match.nameId, match]))
  return after.flatMap((match): MatchNews[] => {
    const previous = known.get(match.nameId)
    if (match.bothTop && !previous?.bothTop) return [{ nameId: match.nameId, kind: 'favourite' }]
    return previous ? [] : [{ nameId: match.nameId, kind: 'match' }]
  })
}
