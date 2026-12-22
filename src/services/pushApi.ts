import { toApiError } from './errors'
import { supabase } from './supabase'

const FUNCTION_NAME = 'notify-match'

export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

async function saveSubscription(subscription: PushSubscription, language: string): Promise<void> {
  const { endpoint, keys } = subscription.toJSON()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth, p_language: language,
  })
  if (error) throw toApiError(error)
}

export const pushApi = {
  isEnabled: async () => Notification.permission === 'granted' && (await currentSubscription()) !== null,

  /** Resolves to false when the user declines the browser's permission prompt. */
  async enable(language: string): Promise<boolean> {
    if ((await Notification.requestPermission()) !== 'granted') return false
    const { data, error } = await supabase.functions.invoke<{ publicKey: string }>(FUNCTION_NAME, { method: 'GET' })
    if (error || !data) throw toApiError(error ?? new Error('no key'))
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: data.publicKey,
    })
    await saveSubscription(subscription, language)
    return true
  },

  async disable(): Promise<void> {
    const subscription = await currentSubscription()
    if (!subscription) return
    await supabase.rpc('delete_push_subscription', { p_endpoint: subscription.endpoint })
    await subscription.unsubscribe()
  },

  /** Keeps the stored language and owner current, e.g. after joining another couple. */
  async refresh(language: string): Promise<void> {
    const subscription = await currentSubscription()
    if (subscription) await saveSubscription(subscription, language)
  },

  /** Asks the server to notify the partner about new matches. */
  notifyPartner(): void {
    supabase.functions.invoke(FUNCTION_NAME, { method: 'POST' }).catch(() => {})
  },
}
