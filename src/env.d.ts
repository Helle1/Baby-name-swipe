/// <reference types="vite/client" />
/** When this version was built, as an ISO date. */
declare const __BUILD_TIME__: string
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_KEY: string
  readonly VITE_TURNSTILE_SITE_KEY?: string
}
