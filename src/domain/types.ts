import type { NameText } from './nameFile'

export type Gender = 'girl' | 'boy'
/** "any" is a search for a child whose sex is not known: both lists are offered. */
export type SearchGender = Gender | 'any'
export type Stars = 1 | 2 | 3 | 4 | 5

export interface Search {
  id: string
  label: string
  gender: SearchGender
  nameLocale: string
  shuffleSeed: number
  archived: boolean
}

export interface CatalogVersion {
  locale: string
  gender: Gender
  version: number
}

export interface CoupleState {
  coupleId: string
  partnerJoined: boolean
  inviteOpen: boolean
  searches: Search[]
  catalogs: CatalogVersion[]
}

export interface BabyName {
  id: number
  name: string
  count: number
  gender: Gender
  variants: string[]
  texts: Record<string, NameText>
  /** Styles and traditions; empty if unknown, missing in copies stored by older versions. */
  styles?: string[]
}

export interface Catalog {
  version: number
  names: BabyName[]
}

export interface Swipe {
  nameId: number
  /** null after an undo */
  liked: boolean | null
  stars: Stars | null
  changedAt: string
}

export interface Match {
  nameId: number
  /** Both partners gave five stars. */
  bothTop: boolean
  matchedAt: string
}

export function gendersOf(search: Search): Gender[] {
  return search.gender === 'any' ? ['girl', 'boy'] : [search.gender]
}
