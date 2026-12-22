import { describe, expect, it } from 'vitest'
import { buildDeck } from '../../src/domain/deck'
import { accessUrl, inviteUrl, nameSlug, parseLink } from '../../src/domain/links'
import { addExcludedNames, countActiveCriteria, filterNames, NO_FILTER, type NameFilter } from '../../src/domain/nameFilter'
import { parseNameFile, TEMPLATE_CSV, toCsv } from '../../src/domain/nameFile'
import { createNameIndex, searchNames } from '../../src/domain/nameSearch'
import { mergeRareSpellings } from '../../src/domain/nameVariants'
import { findMatchNews, mergeSwipes, rankResults } from '../../src/domain/swipes'
import type { BabyName, Match, Swipe } from '../../src/domain/types'

const babyName = (id: number, name = `Name${id}`): BabyName => ({ id, name, count: 0, gender: 'girl', variants: [], texts: {} })
const swipe = (nameId: number, liked: boolean | null, stars: Swipe['stars'] = null, changedAt = '2026-01-01T00:00:00Z'): Swipe =>
  ({ nameId, liked, stars, changedAt })
const match = (nameId: number, bothTop = false): Match => ({ nameId, bothTop, matchedAt: '2026-01-01T00:00:00Z' })

describe('mergeRareSpellings', () => {
  const merge = (entries: [string, number][]) =>
    mergeRareSpellings(entries.map(([name, count]) => ({ name, count, variants: [] })))

  it('folds rare spellings into the closest common one', () => {
    const result = merge([['Kathrin', 5000], ['Katrin', 6000], ['Cathrin', 49], ['Catrin', 10]])
    expect(result.map((entry) => entry.name)).toEqual(['Katrin', 'Kathrin'])
    expect(result.map((entry) => entry.variants)).toEqual([['Catrin'], ['Cathrin']])
  })
  it('keeps spellings that occur at least 50 times', () => {
    expect(merge([['Hannah', 900], ['Hanna', 50]])).toHaveLength(2)
  })
  it('keeps related but different names', () => {
    expect(merge([['Katharina', 900], ['Katrin', 9], ['Marie', 90], ['Mari', 3]])).toHaveLength(4)
  })
  it('represents an all-rare group by its most frequent spelling', () => {
    expect(merge([['Janika', 40], ['Yannika', 3]])).toEqual([{ name: 'Janika', count: 40, variants: ['Yannika'] }])
  })
  it('does not lump names without Latin letters together', () => {
    expect(merge([['Анна', 1], ['Мария', 1]])).toHaveLength(2)
  })
})

describe('name files', () => {
  it('reads the template and survives a round trip', () => {
    const { records, invalidLines } = parseNameFile(TEMPLATE_CSV)
    expect(invalidLines).toEqual([])
    expect(records[0]).toEqual({
      name: 'Anna', count: 39543, variants: ['Ánna'], styles: ['german', 'italian', 'slavic', 'christian'],
      texts: {
        de: { origin: 'Hebräisch', meaning: 'die Begnadete, Form von Hannah' },
        en: { origin: 'Hebrew', meaning: 'favour, grace, form of Hannah' },
      },
    })
    expect(parseNameFile(toCsv(records, ['de', 'en'])).records).toEqual(records)
  })
  it('reads quoted cells and reports bad lines', () => {
    const { records, invalidLines } = parseNameFile('\uFEFFname;count;meaning_de\r\n"A ""B""";1;"x; y"\r\nMia;viele;\r\n;3;')
    expect(records).toMatchObject([{ name: 'A "B"', texts: { de: { meaning: 'x; y' } } }])
    expect(invalidLines).toEqual([3, 4])
  })
  it('reads plain lists with counts', () => {
    expect(parseNameFile('Anna (39.543)\nMia').records).toMatchObject([{ name: 'Anna', count: 39543 }, { name: 'Mia', count: 0 }])
  })
})

describe('buildDeck', () => {
  const names = Array.from({ length: 3000 }, (_, i) => babyName(i + 1))
  it('offers frequent names first, in an order both partners share', () => {
    const deck = buildDeck(names, 42)
    expect(deck).toHaveLength(3000)
    expect(deck.slice(0, 1000).every((name) => name.id <= 1000)).toBe(true)
    expect(deck).toEqual(buildDeck(names, 42))
    expect(deck).not.toEqual(buildDeck(names, 43))
    expect(deck.slice(0, 10).map((name) => name.id)).not.toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })
  it('keeps the order of the others when a rare name is added', () => {
    const before = buildDeck(names, 7).map((name) => name.id)
    const after = buildDeck([...names, babyName(9999)], 7).map((name) => name.id)
    expect(after.filter((id) => id !== 9999)).toEqual(before)
  })
})

describe('filterNames', () => {
  const list: [string, number][] = [
    ['Anna', 33000], ['Anna-Maria', 900], ['Sophie', 9000], ['Sofie', 800], ['Özlem', 60], ['Ea', 3], ['Alexandra', 0]]
  const names = list.map(([name, count], id) => ({ ...babyName(id, name), count }))
  const shown = (filter: Partial<NameFilter>) => filterNames(names, { ...NO_FILTER, ...filter }).map((name) => name.name)

  it('shows everything by default', () => expect(shown({})).toHaveLength(names.length))
  it('hides double names', () => expect(shown({ hideDoubleNames: true })).not.toContain('Anna-Maria'))
  it('hides rare names but keeps names without a count', () => {
    expect(shown({ minCount: 100 })).toEqual(['Anna', 'Anna-Maria', 'Sophie', 'Sofie', 'Alexandra'])
  })
  it('keeps the chosen lengths, counting letters only', () => {
    expect(shown({ lengths: ['short'] })).toEqual(['Anna', 'Ea'])
    expect(shown({ lengths: ['short', 'long'] })).toEqual(['Anna', 'Anna-Maria', 'Ea', 'Alexandra'])
  })
  it('hides or keeps first letters and files umlauts under the plain letter', () => {
    expect(shown({ letters: ['A', 'O'] })).toEqual(['Sophie', 'Sofie', 'Ea'])
    expect(shown({ letters: ['O'], letterMode: 'only' })).toEqual(['Özlem'])
  })
  it('excludes single names, with or without similar spellings', () => {
    expect(shown({ excludedNames: ['sophie', 'anna'], excludeSimilar: false })).toEqual(['Anna-Maria', 'Sofie', 'Özlem', 'Ea', 'Alexandra'])
    expect(shown({ excludedNames: ['Sophie'] })).not.toContain('Sofie')
  })
  it('filters by style and tradition, and by default leaves out names of unknown style', () => {
    const styled = Object.entries({
      Luca: ['italian', 'german'], Marie: ['french', 'christian'], Adam: ['english', 'christian', 'muslim'], Ali: ['turkish', 'muslim'], Xy: [],
    }).map(([name, styles], id) => ({ ...babyName(id, name), styles }))
    const old = babyName(9, 'Old') // stored by a version without styles
    const find = (filter: Partial<NameFilter>) => filterNames([...styled, old], { ...NO_FILTER, ...filter }).map((name) => name.name)
    expect(find({ styles: ['italian', 'french'] })).toEqual(['Luca', 'Marie'])
    expect(find({ styles: ['italian'], includeUnassigned: true })).toEqual(['Luca', 'Xy', 'Old'])
    expect(find({ styles: ['german', 'turkish'], styleMode: 'hide' })).toEqual(['Marie', 'Adam', 'Xy', 'Old'])
    expect(find({ traditions: ['christian'] })).toEqual(['Marie', 'Adam'])
    expect(find({ traditions: ['none', 'muslim'] })).toEqual(['Luca', 'Adam', 'Ali'])
    expect(find({ styles: ['english', 'french'], traditions: ['muslim'] })).toEqual(['Adam'])
  })
  it('counts active criteria and reads several names at once', () => {
    expect(countActiveCriteria({ ...NO_FILTER, minCount: 10, letterMode: 'only', excludedNames: ['Max'] })).toBe(2)
    expect(addExcludedNames(['Max'], ' max, Moritz,, ')).toEqual(['Max', 'Moritz'])
  })
})

describe('searchNames', () => {
  const names = ['Marie', 'Anna', 'Annika', 'Marianna', 'Sofie', 'Özlem', 'Anna-Lena', 'Анна'].map((name, id) => babyName(id, name))
  names[0]!.variants = ['Mary']
  const find = (query: string, limit = 10) => searchNames(createNameIndex(names), query, limit).map((name) => name.name)

  it('ranks the exact name before beginnings and parts', () => {
    expect(find(' anna ')).toEqual(['Anna', 'Anna-Lena', 'Marianna'])
    expect(find('ann', 2)).toEqual(['Anna', 'Annika'])
  })
  it('finds other spellings and variants', () => {
    expect(find('Sophie')).toEqual(['Sofie'])
    expect(find('Sophi')).toEqual(['Sofie'])
    expect(find('Mary')).toContain('Marie')
    expect([find('ozlem'), find('Oezlem'), find('özlem')]).toEqual([['Özlem'], ['Özlem'], ['Özlem']])
    expect(find('анна')).toEqual(['Анна'])
  })
  it('finds nothing for an empty or unknown name', () => {
    expect([find(''), find(' - '), find('Xyz'), find('Aaa')]).toEqual([[], [], [], []])
  })
})

describe('swipes', () => {
  it('keeps the most recent change', () => {
    const local = new Map([[1, swipe(1, true, 5, '2026-01-02T00:00:00Z')], [2, swipe(2, true, null, '2026-01-01T00:00:00Z')]])
    const merged = mergeSwipes(local, [swipe(1, false), swipe(2, false, null, '2026-01-03T00:00:00+00:00')])
    expect(merged.get(1)!.stars).toBe(5)
    expect(merged.get(2)!.liked).toBe(false)
  })
  it('groups results and sorts them by my stars', () => {
    const names = [1, 2, 3, 4, 5].map((id) => babyName(id))
    const swipes = new Map([swipe(1, true, 5), swipe(2, true, 2), swipe(3, true, 4), swipe(4, true), swipe(5, false)].map((s) => [s.nameId, s]))
    const results = rankResults(names, swipes, [match(1, true), match(2), match(3)])
    expect(results.sharedFavourites.map((r) => r.name.id)).toEqual([1])
    expect(results.matches.map((r) => r.name.id)).toEqual([3, 2])
    expect(results.onlyMine.map((r) => r.name.id)).toEqual([4])
  })
  it('announces new matches and new shared favourites once', () => {
    expect(findMatchNews([match(1), match(2)], [match(1), match(2, true), match(3)])).toEqual([
      { nameId: 2, kind: 'favourite' }, { nameId: 3, kind: 'match' },
    ])
  })
})

describe('links', () => {
  const token = 'ab'.repeat(32)
  it('recognises links inside a pasted message', () => {
    expect(parseLink(`Mach mit: ${inviteUrl('https://x.at/App/', token)} :)`)).toEqual({ kind: 'invite', token })
    expect(parseLink(accessUrl('https://x.at/App/', token))).toEqual({ kind: 'access', token })
    expect(parseLink('https://x.at')).toBeNull()
  })
  it('gives every spelling its own slug', () => {
    expect(nameSlug('Zoë')).toBe('zo_eb')
    expect(nameSlug('Anna-Lena')).toBe('anna-lena')
  })
})
