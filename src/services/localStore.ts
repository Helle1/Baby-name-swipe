import { clear, createStore, get, set } from 'idb-keyval'
import type { Catalog, CoupleState, Gender, Match, Swipe } from '../domain/types'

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
  getCatalog: (locale: string, gender: Gender) => get<Catalog>(catalogKey(locale, gender), store),
  setCatalog: (locale: string, gender: Gender, catalog: Catalog) => set(catalogKey(locale, gender), catalog, store),
  getSearch: (id: string) => get<StoredSearch>(`search:${id}`, store),
  setSearch: (id: string, search: StoredSearch) => set(`search:${id}`, search, store),
  clear: () => clear(store),
}
