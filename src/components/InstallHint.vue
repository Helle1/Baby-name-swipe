<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { isInstalled, isIos } from '../services/platform'
import { usePreference } from '../services/preferences'
import { useNamesStore } from '../stores/names'
import { useUiStore } from '../stores/ui'
import BaseDialog from './BaseDialog.vue'

/** People should know what the app does before it asks for a place on their home screen. */
const SWIPES_BEFORE_ASKING = 5
const PAUSE = 14 * 24 * 60 * 60 * 1000

const route = useRoute()
const names = useNamesStore()
const ui = useUiStore()
const pausedUntil = usePreference<string>('install-hint-paused-until', '')

/** iPhones have no install button, only steps to follow. */
const showSteps = ref(false)
/** An installed iPhone app starts empty, so installing before the first search saves moving everything. */
const isFreshIphone = computed(() => isIos && route.path === '/welcome')
const isUsed = computed(() => route.path === '/swipe' && names.swipes.size >= SWIPES_BEFORE_ASKING)
const isVisible = computed(() =>
  !isInstalled() && (isIos || ui.installPrompt !== null) && (isFreshIphone.value || isUsed.value)
  && new Date().toISOString() >= pausedUntil.value)

const pause = () => { pausedUntil.value = new Date(Date.now() + PAUSE).toISOString() }
async function install() {
  if (isIos) {
    showSteps.value = true
    return
  }
  await ui.install()
  pause()
}
function closeSteps() {
  showSteps.value = false
  pause()
}
</script>

<template>
  <aside v-if="isVisible" class="hint" :class="{ 'above-nav': !isFreshIphone }" :aria-label="$t('install.title')">
    <b>{{ $t('install.title') }}</b>
    <button class="button compact primary" @click="install">{{ isIos ? $t('install.iosHow') : $t('install.accept') }}</button>
    <button class="close" :aria-label="$t('install.later')" @click="pause">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
    <BaseDialog v-if="showSteps" :title="$t('install.title')" @close="closeSteps">
      <ol>
        <li v-if="!isFreshIphone">{{ $t('install.iosAccess') }}</li>
        <li>{{ $t('install.iosShare') }}</li>
        <li>{{ $t('install.iosAdd') }}</li>
        <li>{{ isFreshIphone ? $t('install.iosFresh') : $t('install.iosPaste') }}</li>
      </ol>
      <template #footer>
        <RouterLink v-if="!isFreshIphone" class="button primary" to="/more" @click="closeSteps">{{ $t('install.iosToAccess') }}</RouterLink>
        <button class="button" @click="closeSteps">{{ $t('common.close') }}</button>
      </template>
    </BaseDialog>
  </aside>
</template>

<style scoped>
.hint {
  position: fixed; left: 50%; bottom: calc(12px + env(safe-area-inset-bottom)); z-index: 15; translate: -50%;
  display: flex; align-items: center; gap: 8px; width: min(528px, calc(100vw - 24px)); padding: 8px 6px 8px 16px;
  border: 2px solid var(--line); border-radius: 20px; background: var(--paper); box-shadow: var(--shadow);
}
.above-nav { bottom: calc(var(--nav-height) + 8px + env(safe-area-inset-bottom)); }
.hint > b { flex: 1; line-height: 1.25; }
.close { flex: none; display: grid; place-content: center; width: 44px; height: 44px; padding: 0; border: 0; background: none; color: var(--ink-soft); }
.close svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; }
ol { display: grid; gap: 10px; margin: 0; padding-left: 1.4em; }
</style>
