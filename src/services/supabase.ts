import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY

const authOptions = { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }

/** Anonymous session of the person who swipes. */
export const supabase = createClient(url, key, { auth: { ...authOptions, storageKey: 'bnf-auth' } })

/** Separate session, so that an admin login does not replace the anonymous one. */
export const adminSupabase = createClient(url, key, { auth: { ...authOptions, storageKey: 'bnf-admin-auth' } })
