import type { BabyName } from './types'

/** The most frequent names are offered first, so couples start with names they know. */
export const FREQUENT_NAMES_FIRST = 1000

/** Well-distributed 32-bit hash of a seed and an id (MurmurHash3 finalizer). */
function hash(seed: number, id: number): number {
  let h = (seed ^ Math.imul(id, 0x9e3779b1)) | 0
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

function shuffle(names: readonly BabyName[], seed: number): BabyName[] {
  return names
    .map((name) => ({ name, order: hash(seed, name.id) }))
    .sort((a, b) => a.order - b.order || a.name.id - b.name.id)
    .map((entry) => entry.name)
}

/**
 * Random order that depends only on the seed. Both partners share the seed and
 * therefore see the same names around the same time, which makes matches likely
 * even though the list is very long.
 * Expects the names sorted by frequency.
 */
export function buildDeck(names: readonly BabyName[], seed: number, frequentFirst = FREQUENT_NAMES_FIRST): BabyName[] {
  return [...shuffle(names.slice(0, frequentFirst), seed), ...shuffle(names.slice(frequentFirst), seed)]
}
