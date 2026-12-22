<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import AppNav from './components/AppNav.vue'
import InstallHint from './components/InstallHint.vue'
import MatchDialog from './components/MatchDialog.vue'
import UpdateBanner from './components/UpdateBanner.vue'
import { language } from './i18n'
import { coupleApi } from './services/coupleApi'
import { pushApi } from './services/pushApi'
import { useCoupleStore } from './stores/couple'
import { useNamesStore } from './stores/names'
import { useUiStore } from './stores/ui'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const couple = useCoupleStore()
const names = useNamesStore()
const ui = useUiStore()

const showNav = computed(() => couple.state !== null && !route.meta.public)

watch(() => couple.currentSearch, (search) => {
  if (search) names.open(search).catch(() => ui.showToast(t('errors.offline')))
  else names.close()
}, { immediate: true })

let stopListening: (() => void) | undefined
watch(() => couple.state?.coupleId, async (id) => {
  stopListening?.()
  stopListening = undefined
  if (!id) {
    if (couple.isLoaded && !route.meta.public) await router.replace('/welcome')
    return
  }
  coupleApi.trackEvent('app_opened')
  pushApi.refresh(language.value).catch(() => {})
  const stop = await coupleApi.listen(id, (event) => {
    if (event === 'matches_changed') void names.reload()
    else void catchUp()
  }).catch(() => undefined)
  if (couple.state?.coupleId === id) stopListening = stop
  else stop?.()
}, { immediate: true })

/** Live events are lost while the phone sleeps, so check again on return. */
async function catchUp() {
  if (!couple.state || document.visibilityState !== 'visible') return
  await couple.refresh().catch(() => {})
  await names.reload()
}
const trackInstall = () => coupleApi.trackEvent('app_installed')

watch(() => couple.isLoaded, (loaded) => { if (loaded) void catchUp() })
watch(language, (value) => pushApi.refresh(value).catch(() => {}))
onMounted(() => {
  document.addEventListener('visibilitychange', catchUp)
  window.addEventListener('online', catchUp)
  window.addEventListener('appinstalled', trackInstall)
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', catchUp)
  window.removeEventListener('online', catchUp)
  window.removeEventListener('appinstalled', trackInstall)
  stopListening?.()
})
</script>

<template>
  <div :class="{ 'has-nav': showNav }">
    <UpdateBanner />
    <RouterView />
    <AppNav v-if="showNav" />
    <InstallHint />
    <MatchDialog v-if="showNav" />
    <div class="toast" role="status" :class="{ visible: ui.toast }">{{ ui.toast }}</div>
  </div>
</template>

<style scoped>
.toast {
  position: fixed; left: 50%; bottom: calc(var(--nav-height) + 20px + env(safe-area-inset-bottom)); z-index: 30;
  width: max-content; max-width: calc(100vw - 32px); padding: 10px 18px; border-radius: 16px;
  background: var(--ink); color: var(--sky); font-weight: 700;
  transform: translateX(-50%); opacity: 0; pointer-events: none; transition: opacity .2s;
}
.toast.visible { opacity: 1; }
</style>
