import { ref } from 'vue'

const CHECK_INTERVAL = 15 * 60 * 1000

/** A newer version is downloaded and starts as soon as the person agrees. */
const isUpdateReady = ref(false)
let registration: ServiceWorkerRegistration | undefined

/** Resolves once the worker is downloaded, or has failed. */
function whenInstalled(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (worker.state === 'installing') return
      worker.removeEventListener('statechange', check)
      // Without a controller this is the first installation, not an update.
      if (worker.state === 'installed' && navigator.serviceWorker.controller) isUpdateReady.value = true
      resolve()
    }
    worker.addEventListener('statechange', check)
    check()
  })
}

async function start(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  // Also fires when the update was accepted in another tab.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (isUpdateReady.value) location.reload() })

  registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  registration.addEventListener('updatefound', () => { if (registration?.installing) void whenInstalled(registration.installing) })
  for (const worker of [registration.waiting, registration.installing]) if (worker) void whenInstalled(worker)

  const checkQuietly = () => { if (navigator.onLine) check().catch(() => {}) }
  setInterval(checkQuietly, CHECK_INTERVAL)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkQuietly() })
}

/** Asks the server for a newer version and tells whether one is ready. Rejects without a network. */
async function check(): Promise<boolean> {
  if (!registration) return false
  await registration.update()
  const worker = registration.installing ?? registration.waiting
  if (worker) await whenInstalled(worker)
  return isUpdateReady.value
}

function apply(): void {
  if (registration?.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
  else location.reload()
}

export const appUpdate = { isUpdateReady, start, check, apply }
