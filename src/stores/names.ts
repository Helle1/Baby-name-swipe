import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { buildDeck } from '../domain/deck'
import { filterNames, NO_FILTER, type NameFilter } from '../domain/nameFilter'
import { countDecided, findMatchNews, isDecided, mergeSwipes, rankResults, type MatchNews } from '../domain/swipes'
import { gendersOf, type BabyName, type Gender, type Match, type Search, type Stars, type Swipe } from '../domain/types'
import { coupleApi } from '../services/coupleApi'
import { CATALOG_FORMAT, localStore } from '../services/localStore'
import { pushApi } from '../services/pushApi'
import { useCoupleStore } from './couple'

const BATCH_SIZE = 200
const UNDO_LIMIT = 50

/**
 * Names, likes, stars and matches of the open search. Every change is stored on
 * the device first and sent afterwards, so swiping also works offline.
 */
export const useNamesStore = defineStore('names', () => {
  const couple = useCoupleStore()

  const search = shallowRef<Search | null>(null)
  const names = shallowRef<BabyName[]>([])
  const swipes = shallowRef<Map<number, Swipe>>(new Map())
  const matches = shallowRef<Match[]>([])
  const gender = ref<Gender>('girl')
  const filter = shallowRef<NameFilter>(NO_FILTER)
  const news = ref<(MatchNews & { name: BabyName })[]>([])
  const undoStack = shallowRef<number[]>([])
  const isReady = ref(false)

  let pending = new Set<number>()
  let hasSynced = false
  let reloadRequested = true
  let running: Promise<void> | null = null
  let runAgain = false

  const namesById = computed(() => new Map(names.value.map((name) => [name.id, name])))
  /** The girls' or boys' list that is open, sorted by frequency. */
  const listNames = computed(() => names.value.filter((name) => name.gender === gender.value))
  const deck = computed(() => (search.value ? buildDeck(listNames.value, search.value.shuffleSeed) : []))
  /** Filtered after shuffling, so partners with different filters still share the order. */
  const visibleDeck = computed(() => filterNames(deck.value, filter.value))
  const upcoming = computed(() => {
    const next: BabyName[] = []
    for (const name of visibleDeck.value) {
      if (!isDecided(swipes.value.get(name.id))) next.push(name)
      if (next.length === 2) break
    }
    return next
  })
  const decidedCount = computed(() => countDecided(visibleDeck.value, swipes.value))
  const results = computed(() => rankResults(listNames.value, swipes.value, matches.value))
  const liked = computed(() =>
    [...results.value.sharedFavourites, ...results.value.matches, ...results.value.onlyMine])
  const unratedCount = computed(() => liked.value.filter((entry) => entry.stars === 0).length)
  const canUndo = computed(() => undoStack.value.length > 0)

  async function open(next: Search): Promise<void> {
    if (search.value?.id === next.id) {
      search.value = next
      return
    }
    isReady.value = false
    const [stored, storedFilter] = await Promise.all([localStore.getSearch(next.id), localStore.getFilter(next.id)])
    search.value = next
    filter.value = { ...NO_FILTER, ...storedFilter }
    swipes.value = new Map(stored?.swipes.map((swipe) => [swipe.nameId, swipe]))
    pending = new Set(stored?.pending)
    matches.value = stored?.matches ?? []
    hasSynced = stored?.matches != null
    reloadRequested = true
    undoStack.value = []
    news.value = []
    if (!gendersOf(next).includes(gender.value)) gender.value = gendersOf(next)[0]!
    try {
      await loadNames(next)
    } finally {
      isReady.value = true
    }
    await sync()
  }

  function close(): void {
    search.value = null
    names.value = []
    swipes.value = new Map()
    matches.value = []
    pending.clear()
  }

  /** Uses the offline copy unless the server has a newer version of the list. */
  async function loadNames(target: Search): Promise<void> {
    const catalogs = await Promise.all(gendersOf(target).map(async (listGender) => {
      const local = await localStore.getCatalog(target.nameLocale, listGender)
      const current = couple.state?.catalogs.find(
        (catalog) => catalog.locale === target.nameLocale && catalog.gender === listGender)
      const isFresh = local?.version === current?.version && local?.format === CATALOG_FORMAT
      if (!current || isFresh) return local?.names ?? []
      try {
        const fresh = await coupleApi.getCatalog(target.nameLocale, listGender)
        await localStore.setCatalog(target.nameLocale, listGender, fresh)
        return fresh.names
      } catch (error) {
        if (local) return local.names
        throw error
      }
    }))
    if (search.value?.id === target.id) names.value = catalogs.flat()
  }

  // The server has a newer list while this one is open.
  watch(() => JSON.stringify(couple.state?.catalogs), () => {
    if (search.value && isReady.value) loadNames(search.value).catch(() => {})
  })

  function change(nameId: number, liked: boolean | null, stars: Stars | null): void {
    const swipe: Swipe = { nameId, liked, stars, changedAt: new Date().toISOString() }
    swipes.value = new Map(swipes.value).set(nameId, swipe)
    pending.add(nameId)
    void persist()
    void sync()
  }

  function decide(nameId: number, liked: boolean): void {
    undoStack.value = [...undoStack.value, nameId].slice(-UNDO_LIMIT)
    change(nameId, liked, null)
  }

  function undo(): void {
    const nameId = undoStack.value.at(-1)
    if (nameId === undefined) return
    undoStack.value = undoStack.value.slice(0, -1)
    change(nameId, null, null)
  }

  function setFilter(next: NameFilter): void {
    if (!search.value) return
    filter.value = next
    // Undoing a name the filter now hides would remove a decision unseen.
    undoStack.value = []
    void localStore.setFilter(search.value.id, next)
  }

  /** Likes a name outside the deck. It leaves the undo history, which would otherwise revert this like. */
  function like(nameId: number): void {
    undoStack.value = undoStack.value.filter((id) => id !== nameId)
    change(nameId, true, null)
  }
  /** Makes a name undecided again, so it comes back while swiping. */
  const clear = (nameId: number) => change(nameId, null, null)

  const rate = (nameId: number, stars: Stars) => change(nameId, true, stars)
  const unlike = (nameId: number) => change(nameId, false, null)

  async function persist(): Promise<void> {
    if (!search.value) return
    await localStore.setSearch(search.value.id, {
      swipes: [...swipes.value.values()],
      pending: [...pending],
      matches: hasSynced ? matches.value : null,
    })
  }

  /** Runs one sync at a time; a request during a running sync starts another one. */
  function sync(): Promise<void> {
    if (running) {
      runAgain = true
      return running
    }
    running = (async () => {
      do {
        runAgain = false
        try {
          await syncOnce()
        } catch {
          return // Offline or server trouble: pending swipes stay queued for the next sync.
        }
      } while (runAgain)
    })().finally(() => (running = null))
    return running
  }

  async function syncOnce(): Promise<void> {
    const target = search.value
    if (!target) return
    let matchesChanged = false
    while (pending.size > 0) {
      const batch = [...pending].slice(0, BATCH_SIZE).map((id) => swipes.value.get(id)!)
      if (await coupleApi.saveSwipes(target.id, batch)) matchesChanged = true
      if (search.value?.id !== target.id) return
      for (const sent of batch) if (swipes.value.get(sent.nameId) === sent) pending.delete(sent.nameId)
      await persist()
    }
    if (matchesChanged) pushApi.notifyPartner()
    if (matchesChanged || !hasSynced || reloadRequested) await pull(target)
  }

  /** Fetches the current matches and swipes from other devices. */
  function reload(): Promise<void> {
    reloadRequested = true
    return sync()
  }

  async function pull(target: Search): Promise<void> {
    reloadRequested = false
    const remote = await coupleApi.syncSearch(target.id).catch((error: unknown) => {
      reloadRequested = true
      throw error
    })
    if (search.value?.id !== target.id) return
    if (hasSynced) announce(findMatchNews(matches.value, remote.matches))
    hasSynced = true
    swipes.value = mergeSwipes(swipes.value, remote.swipes)
    matches.value = remote.matches
    await persist()
  }

  function announce(items: MatchNews[]): void {
    const known = items.flatMap((item) => {
      const name = namesById.value.get(item.nameId)
      return name ? [{ ...item, name }] : []
    })
    news.value = [...news.value, ...known]
  }

  const dismissNews = () => { news.value = news.value.slice(1) }

  return {
    search, listNames, swipes, gender, news, isReady, filter, upcoming, deck, visibleDeck, decidedCount, results, liked, unratedCount, canUndo,
    open, close, loadNames, setFilter, decide, undo, like, clear, rate, unlike, reload, dismissNews,
  }
})
