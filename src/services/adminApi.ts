import type { NameRecord } from '../domain/nameFile'
import type { Gender } from '../domain/types'
import { captchaTokenOrFail } from './captcha'
import { toApiError } from './errors'
import { adminSupabase } from './supabase'

export interface CatalogSummary {
  locale: string
  gender: Gender
  version: number
  updatedAt: string
  names: number
  withMeaning: number
}

export interface UsageCount {
  day: string
  event: string
  count: number
}

export const adminApi = {
  async isAdmin(): Promise<boolean> {
    const { data: session } = await adminSupabase.auth.getSession()
    if (!session.session) return false
    const { data, error } = await adminSupabase.rpc('is_admin')
    if (error) throw toApiError(error)
    return data === true
  },

  /** Resolves to false for a wrong email or password. */
  async signIn(email: string, password: string): Promise<boolean> {
    const captchaToken = await captchaTokenOrFail()
    const { error } = await adminSupabase.auth.signInWithPassword({ email, password, options: { captchaToken } })
    if (error && error.status !== 400) throw toApiError(error)
    return !error
  },

  signOut: () => adminSupabase.auth.signOut({ scope: 'local' }),

  async overview(): Promise<{ catalogs: CatalogSummary[]; usage: UsageCount[] }> {
    const { data, error } = await adminSupabase.rpc('admin_overview')
    if (error) throw toApiError(error)
    return data
  },

  async importNames(locale: string, gender: Gender, names: NameRecord[], replace: boolean): Promise<number> {
    const { data, error } = await adminSupabase.rpc('admin_import_names', {
      p_locale: locale, p_gender: gender, p_names: names, p_replace: replace,
    })
    if (error) throw toApiError(error)
    return data
  },
}
