import { spellingKey, toPlainLetters } from './nameVariants'
import type { BabyName } from './types'

export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
export const NAME_LENGTHS = ['short', 'medium', 'long'] as const
export type NameLength = (typeof NAME_LENGTHS)[number]
/** Choices for the lowest number of times a name was given; 0 shows every name. */
export const MIN_COUNTS = [0, 10, 100] as const

/** Decides which names are offered for swiping. Likes, stars and matches are never affected. */
export interface NameFilter {
  hideDoubleNames: boolean
  minCount: number
  /** Only these lengths; empty shows all. */
  lengths: NameLength[]
  letterMode: 'hide' | 'only'
  /** Empty means the first letter does not matter. */
  letters: string[]
  excludedNames: string[]
  excludeSimilar: boolean
}

export const NO_FILTER: Readonly<NameFilter> = {
  hideDoubleNames: false, minCount: 0, lengths: [], letterMode: 'hide', letters: [], excludedNames: [], excludeSimilar: true,
}

const isDoubleName = (name: string) => /[-\s]/.test(name)
/** "Özlem" is found under O. */
const firstLetter = (name: string) => toPlainLetters(name.slice(0, 1)).charAt(0).toUpperCase()
const exactKey = (name: string) => name.normalize('NFC').toLocaleLowerCase('de')

function lengthOf(name: string): NameLength {
  const letters = name.replace(/[^\p{L}]/gu, '').length
  if (letters <= 4) return 'short'
  return letters <= 7 ? 'medium' : 'long'
}

/** Number of criteria that currently hide names. */
export function countActiveCriteria(filter: NameFilter): number {
  return [
    filter.hideDoubleNames, filter.minCount > 0, filter.lengths.length > 0, filter.letters.length > 0,
    filter.excludedNames.length > 0,
  ].filter(Boolean).length
}

export function filterNames(names: readonly BabyName[], filter: NameFilter): BabyName[] {
  const lengths = new Set(filter.lengths)
  const letters = new Set(filter.letters)
  const toKey = filter.excludeSimilar ? spellingKey : exactKey
  const excluded = new Set(filter.excludedNames.map(toKey))

  return names.filter(({ name, count }) => {
    if (filter.hideDoubleNames && isDoubleName(name)) return false
    // Lists without counts store 0, which says nothing about how rare a name is.
    if (count > 0 && count < filter.minCount) return false
    if (lengths.size && !lengths.has(lengthOf(name))) return false
    if (letters.size && letters.has(firstLetter(name)) !== (filter.letterMode === 'only')) return false
    return !excluded.size || !excluded.has(toKey(name))
  })
}

/** Adds the names of a comma-separated input, without repeating one. */
export function addExcludedNames(current: readonly string[], input: string): string[] {
  const result = [...current]
  for (const name of input.split(/[,;\n]/).map((part) => part.trim())) {
    if (name && !result.some((known) => exactKey(known) === exactKey(name))) result.push(name)
  }
  return result
}
