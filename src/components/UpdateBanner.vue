<script setup lang="ts">
import { useRegisterSW } from 'virtual:pwa-register/vue'

const CHECK_INTERVAL = 60 * 60 * 1000

const { needRefresh, updateServiceWorker } = useRegisterSW({
  onRegisteredSW(_url, registration) {
    if (!registration) return
    const check = () => { if (navigator.onLine) registration.update().catch(() => {}) }
    setInterval(check, CHECK_INTERVAL)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
  },
})
</script>

<template>
  <div v-if="needRefresh" class="banner" role="status">
    <span>{{ $t('update.text') }}</span>
    <button class="button compact primary" @click="updateServiceWorker()">{{ $t('update.action') }}</button>
  </div>
</template>

<style scoped>
.banner {
  position: sticky; top: 0; z-index: 20; display: flex; flex-wrap: wrap; justify-content: center; align-items: center;
  gap: 8px 16px; padding: calc(8px + env(safe-area-inset-top)) 16px 8px; background: var(--tone-2); font-weight: 700;
}
</style>
