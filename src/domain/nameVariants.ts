/** Names counted fewer times than this are folded into a more common spelling. */
export const RARE_NAME_THRESHOLD = 50

export interface CountedName {
  name: string
  count: number
  variants: string[]
}

const UMLAUTS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss', ı: 'i', ł: 'l', ø: 'oe', æ: 'ae', đ: 'd' }

export function toPlainLetters(name: string): string {
  return name
    .normalize('NFC')
    .toLocaleLowerCase('de')
    .replace(/[äöüßıłøæđ]/g, (letter) => UMLAUTS[letter] ?? letter)
    .normalize('NFD')
    .replace(/[^a-z]/g, '')
}

/**
 * Two spellings share a key when a German speaker would pronounce them alike,
 * e.g. Kathrin/Katrin/Cathrin or Sofie/Sophie. Related but distinct names
 * (Katharina/Katrin) keep different keys.
 */
export function spellingKey(name: string): string {
  const key = toPlainLetters(name)
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/chr/g, 'kr')
    .replace(/ck/g, 'k')
    .replace(/c(?![heiy])/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/w/g, 'v')
    .replace(/[yj]/g, 'i')
    .replace(/(.)\1+/g, '$1')
    .replace(/(?<=.)h$/, '')
  return key || name
}

export function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      const substitution = previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)
      current.push(Math.min(previous[j]! + 1, current[j - 1]! + 1, substitution))
    }
    previous = current
  }
  return previous[b.length]!
}

/** Most frequent first; equal counts are sorted alphabetically so the result is stable. */
export function byFrequency(a: { name: string; count: number }, b: { name: string; count: number }): number {
  return b.count - a.count || a.name.localeCompare(b.name, 'de')
}

/**
 * Drops rare spellings and lists them as variants of the closest common one.
 * Every spelling at or above the threshold is kept. If a whole group is rare,
 * its most frequent spelling represents it.
 */
export function mergeRareSpellings<T extends CountedName>(names: readonly T[], threshold = RARE_NAME_THRESHOLD): T[] {
  const groups = new Map<string, T[]>()
  for (const entry of [...names].sort(byFrequency)) {
    const key = spellingKey(entry.name)
    const group = groups.get(key)
    if (group) group.push(entry)
    else groups.set(key, [entry])
  }

  const kept: T[] = []
  for (const group of groups.values()) {
    const common = group.filter((entry) => entry.count >= threshold)
    const mainSpellings = (common.length ? common : group.slice(0, 1)).map((entry) => ({
      ...entry,
      variants: [...entry.variants],
    }))
    for (const rare of group.slice(mainSpellings.length)) {
      const closest = findClosest(rare.name, mainSpellings)
      closest.variants.push(...[rare.name, ...rare.variants].filter((name) => !closest.variants.includes(name)))
    }
    kept.push(...mainSpellings)
  }
  return kept.sort(byFrequency)
}

function findClosest<T extends CountedName>(name: string, candidates: T[]): T {
  const distances = candidates.map((candidate) => editDistance(toPlainLetters(name), toPlainLetters(candidate.name)))
  return candidates[distances.indexOf(Math.min(...distances))]!
}
