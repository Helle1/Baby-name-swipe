import { toApiError } from './errors'

/**
 * Cloudflare Turnstile. Active once VITE_TURNSTILE_SITE_KEY is set; the matching
 * secret key belongs in the Supabase settings, which verify the token.
 */
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string
  remove(widgetId: string): void
}
declare global {
  interface Window { turnstile?: Turnstile }
}

function loadScript(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.onload = () => resolve(window.turnstile!)
    script.onerror = () => {
      script.remove()
      reject(new Error('Failed to fetch captcha'))
    }
    document.head.append(script)
  })
}

/** Resolves to a single-use token, or to undefined while no captcha is set up. */
export async function captchaTokenOrFail(): Promise<string | undefined> {
  try {
    return await solveCaptcha()
  } catch (error) {
    throw toApiError(error as Error)
  }
}

/** Most people see nothing; others get a short check. */
async function solveCaptcha(): Promise<string | undefined> {
  if (!SITE_KEY) return undefined
  const turnstile = await loadScript()
  const container = document.createElement('div')
  container.className = 'captcha'
  document.body.append(container)
  let widgetId: string | undefined
  try {
    return await new Promise<string>((resolve, reject) => {
      widgetId = turnstile.render(container, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        callback: resolve,
        'error-callback': () => reject(new Error('captcha failed')),
      })
    })
  } finally {
    if (widgetId !== undefined) turnstile.remove(widgetId)
    container.remove()
  }
}
