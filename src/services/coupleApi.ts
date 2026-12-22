import type { Catalog, CoupleState, Gender, Match, SearchGender, Swipe } from '../domain/types'
import { captchaTokenOrFail } from './captcha'
import { toApiError } from './errors'
import { supabase } from './supabase'

type CatalogRow = [id: number, name: string, count: number, variants: string[], texts: Record<string, [string, string]>, styles?: string[]]

export interface NewSearch {
  label: string
  gender: SearchGender
  nameLocale: string
}

export type UsageEvent = 'app_opened' | 'app_installed' | 'invite_shared' | 'name_shared'

async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw toApiError(error)
  return data as T
}

const searchArgs = (search: NewSearch) => ({
  p_label: search.label, p_gender: search.gender, p_name_locale: search.nameLocale,
})

export const coupleApi = {
  async hasSession(): Promise<boolean> {
    const { data, error } = await supabase.auth.getSession()
    if (error) throw toApiError(error)
    return data.session !== null
  },

  async signInAnonymously(): Promise<void> {
    if (await this.hasSession()) return
    const captchaToken = await captchaTokenOrFail()
    const { error } = await supabase.auth.signInAnonymously({ options: { captchaToken } })
    if (error) throw toApiError(error)
  },

  /** Null when this device does not belong to a couple. */
  getState: () => rpc<CoupleState | null>('get_my_state'),
  createCouple: (search: NewSearch) => rpc<void>('create_couple', searchArgs(search)),
  createSearch: (search: NewSearch) => rpc<string>('create_search', searchArgs(search)),
  updateSearch: (id: string, label: string, archived: boolean) =>
    rpc<void>('update_search', { p_search: id, p_label: label, p_archived: archived }),

  createInvite: (replacePartner: boolean) => rpc<string>('create_invite', { p_replace_partner: replacePartner }),
  acceptInvite: (token: string, replace: boolean) => rpc<void>('accept_invite', { p_token: token, p_replace: replace }),
  createAccessLink: () => rpc<string>('create_access_link'),
  redeemAccessLink: (token: string, replace: boolean) =>
    rpc<void>('redeem_access_link', { p_token: token, p_replace: replace }),

  async deleteMyData(): Promise<void> {
    await rpc<void>('delete_my_data')
    await supabase.auth.signOut({ scope: 'local' })
  },

  async getCatalog(locale: string, gender: Gender): Promise<Catalog> {
    const catalog = await rpc<{ version: number; names: CatalogRow[] } | null>('get_catalog', {
      p_locale: locale, p_gender: gender,
    })
    if (!catalog) return { version: 0, names: [] }
    return {
      version: catalog.version,
      names: catalog.names.map(([id, name, count, variants, texts, styles]) => ({
        id, name, count, gender, variants, styles,
        texts: Object.fromEntries(
          Object.entries(texts).map(([language, [origin, meaning]]) => [language, { origin, meaning }]),
        ),
      })),
    }
  },

  syncSearch: (id: string) => rpc<{ swipes: Swipe[]; matches: Match[] }>('sync_search', { p_search: id }),

  /** Resolves to true when the list of matches has changed. */
  saveSwipes: (searchId: string, swipes: Swipe[]) =>
    rpc<boolean>('save_swipes', { p_swipes: swipes.map((swipe) => ({ searchId, ...swipe })) }),

  /** Statistics must never get in the user's way, so failures are ignored. */
  trackEvent(event: UsageEvent): void {
    rpc<void>('track_event', { p_event: event }).catch(() => {})
  },

  /** Calls back when the partner joined or left, a search changed, or matches changed. */
  async listen(coupleId: string, onEvent: (event: string) => void): Promise<() => void> {
    await supabase.realtime.setAuth()
    const channel = supabase
      .channel(`couple:${coupleId}`, { config: { private: true } })
      .on('broadcast', { event: '*' }, ({ event }) => onEvent(event))
      .subscribe()
    return () => void supabase.removeChannel(channel)
  },
}
