import { spellingKey, toPlainLetters } from './nameVariants'
import type { BabyName } from './types'

/** Shorter fragments and sound keys would match far too much. */
const MIN_LENGTH_FOR_PARTS = 3

interface Entry {
  name: BabyName
  plain: string
  bare: string
  key: string
}

/** Drops accents and dots, because many people type "Ozlem" for "Özlem". */
const toBareLetters = (name: string) => name.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '')

/** Prepares a list once, so that every keystroke only has to compare. */
export function createNameIndex(names: readonly BabyName[]): Entry[] {
  return names.map((name) => ({
    name, plain: toPlainLetters(name.name), bare: toBareLetters(name.name), key: spellingKey(name.name),
  }))
}

/** Exact names first, then spelling variants, beginnings and parts; frequent names first within each group. */
export function searchNames(index: readonly Entry[], query: string, limit: number): BabyName[] {
  const plain = toPlainLetters(query)
  const bare = toBareLetters(query)
  if (!plain) {
    const text = query.trim().toLowerCase()
    return text ? index.filter((entry) => entry.name.name.toLowerCase().startsWith(text)).slice(0, limit).map((entry) => entry.name) : []
  }
  const key = spellingKey(query)
  const allowParts = plain.length >= MIN_LENGTH_FOR_PARTS

  const rank = (entry: Entry): number | null => {
    if (entry.plain === plain || entry.bare === bare) return 0
    if (entry.key === key || entry.name.variants.some((variant) => toPlainLetters(variant) === plain)) return 1
    if (entry.plain.startsWith(plain) || (bare && entry.bare.startsWith(bare))) return 2
    if (key.length >= MIN_LENGTH_FOR_PARTS && entry.key.startsWith(key)) return 3
    return allowParts && entry.plain.includes(plain) ? 4 : null
  }
  const groups: BabyName[][] = [[], [], [], [], []]
  for (const entry of index) {
    const position = rank(entry)
    if (position !== null) groups[position]!.push(entry.name)
  }
  return groups.flat().slice(0, limit)
}
