<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { language, UI_LANGUAGES } from '../i18n'
import { appUpdate } from '../services/appUpdate'
import { isPushSupported, pushApi } from '../services/pushApi'
import { useUiStore } from '../stores/ui'
import { useAction } from './useAction'

const { t, locale } = useI18n()
const ui = useUiStore()
const { busy, run } = useAction()
const pushSupported = isPushSupported()
const pushEnabled = ref(false)
const version = computed(() =>
  new Date(__BUILD_TIME__).toLocaleString(locale.value, { dateStyle: 'medium', timeStyle: 'short' }))

onMounted(async () => { if (pushSupported) pushEnabled.value = await pushApi.isEnabled() })

const togglePush = () => run(async () => {
  if (pushEnabled.value) await pushApi.disable()
  else if (!(await pushApi.enable(language.value))) ui.showToast(t('more.pushDenied'))
  pushEnabled.value = await pushApi.isEnabled()
})

const checkForUpdate = () => run(async () => {
  const isReady = await appUpdate.check().catch(() => null)
  if (isReady === null) ui.showToast(t('errors.offline'))
  else if (!isReady) ui.showToast(t('update.latest'))
})
</script>

<template>
  <section class="panel stack">
    <h2>{{ $t('more.settings') }}</h2>
    <label class="setting">
      {{ $t('more.matchHints') }}
      <input v-model="ui.matchHints" type="checkbox" role="switch" />
    </label>
    <label class="setting">
      {{ $t('more.push') }}
      <input type="checkbox" role="switch" :checked="pushEnabled" :disabled="!pushSupported || busy" @click.prevent="togglePush" />
    </label>
    <p v-if="!pushSupported" class="soft small">{{ $t('more.pushUnsupported') }}</p>
    <label class="setting">
      {{ $t('more.language') }}
      <select v-model="language">
        <option v-for="(label, code) in UI_LANGUAGES" :key="code" :value="code">{{ label }}</option>
      </select>
    </label>
    <button v-if="ui.installPrompt" class="button" @click="ui.install()">{{ $t('more.install') }}</button>
    <button class="button" :disabled="busy" @click="checkForUpdate">{{ $t('update.check') }}</button>
    <p class="soft small">{{ $t('update.version', { date: version }) }}</p>
  </section>
</template>

<style scoped>
.setting { display: flex; justify-content: space-between; align-items: center; gap: 16px; min-height: 48px; }
input {
  flex: none; appearance: none; width: 56px; height: 32px; margin: 0; padding: 4px; border-radius: 16px;
  background: var(--ink-soft); cursor: pointer; transition: background .15s;
}
input::before { content: ''; display: block; width: 24px; height: 24px; border-radius: 50%; background: var(--paper); transition: transform .15s; }
input:checked { background: var(--action); }
input:checked::before { transform: translateX(24px); }
input:disabled { opacity: .4; }
select { min-height: 44px; padding: 4px 12px; border: 2px solid var(--line); border-radius: 14px; background: var(--paper); }
</style>
