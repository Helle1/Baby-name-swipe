import { clear, createStore, get, set } from 'idb-keyval'
import type { NameFilter } from '../domain/nameFilter'
import type { Catalog, CoupleState, Gender, Match, Swipe } from '../domain/types'

/**
 * Raise this when a stored list needs data that earlier versions of the app did
 * not save. 2: styles.
 */
export const CATALOG_FORMAT = 2

export interface StoredCatalog extends Catalog {
  format?: number
}

export interface StoredSearch {
  swipes: Swipe[]
  /** Name ids whose latest swipe has not reached the server yet. */
  pending: number[]
  /** Null until the first sync, so that old matches are not announced as new. */
  matches: Match[] | null
}

const store = createStore('baby-name-finder', 'data')
const catalogKey = (locale: string, gender: Gender) => `catalog:${locale}:${gender}`

/** Offline copy of everything the app needs, kept in IndexedDB. */
export const localStore = {
  getState: () => get<CoupleState>('state', store),
  setState: (state: CoupleState) => set('state', state, store),
  getCatalog: (locale: string, gender: Gender) => get<StoredCatalog>(catalogKey(locale, gender), store),
  setCatalog: (locale: string, gender: Gender, catalog: Catalog) =>
    set(catalogKey(locale, gender), { ...catalog, format: CATALOG_FORMAT } satisfies StoredCatalog, store),
  getSearch: (id: string) => get<StoredSearch>(`search:${id}`, store),
  setSearch: (id: string, search: StoredSearch) => set(`search:${id}`, search, store),
  /** Filters stay on this device; the partner never learns about them. */
  getFilter: (searchId: string) => get<Partial<NameFilter>>(`filter:${searchId}`, store),
  setFilter: (searchId: string, filter: NameFilter) => set(`filter:${searchId}`, filter, store),
  clear: () => clear(store),
}
