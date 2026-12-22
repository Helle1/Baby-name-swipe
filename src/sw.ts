/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'

declare const self: ServiceWorkerGlobalScope

interface PushMessage {
  title: string
  body: string
}

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
clientsClaim()

// A new version waits until the user taps "Update now".
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting()
})

self.addEventListener('push', (event) => {
  const message = event.data?.json() as PushMessage | undefined
  if (message) event.waitUntil(showUnlessOpen(message))
})

/** The open app already shows the match itself. */
async function showUnlessOpen({ title, body }: PushMessage): Promise<void> {
  const windows = await self.clients.matchAll({ type: 'window' })
  if (windows.some((client) => client.visibilityState === 'visible')) return
  await self.registration.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/badge.png', tag: 'match' })
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(openResults())
})

async function openResults(): Promise<void> {
  const url = new URL('#/results', self.registration.scope).href
  const [open] = await self.clients.matchAll({ type: 'window' })
  if (!open) return void (await self.clients.openWindow(url))
  await open.focus()
  await open.navigate(url).catch(() => null)
}
