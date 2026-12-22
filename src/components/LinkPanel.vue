<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { share, type ShareResult } from '../services/share'
import { useUiStore } from '../stores/ui'

const props = defineProps<{ title: string; hint: string; shareText: string; url: string }>()
const emit = defineEmits<{ shared: [] }>()
const { t } = useI18n()
const ui = useUiStore()

const copy = () => navigator.clipboard.writeText(props.url)

async function run(action: () => Promise<ShareResult | void>) {
  try {
    const result = await action()
    if (result === 'cancelled') return
    if (result !== 'shared') ui.showToast(t('common.copied'))
    emit('shared')
  } catch {
    ui.showToast(t('errors.unknown'))
  }
}
</script>

<template>
  <div class="link stack">
    <h3>{{ title }}</h3>
    <p class="small">{{ hint }}</p>
    <input readonly :value="props.url" :aria-label="title" @focus="($event.target as HTMLInputElement).select()" />
    <div class="row">
      <button class="button compact primary" @click="run(() => share(shareText, url))">{{ $t('more.share') }}</button>
      <button class="button compact" @click="run(copy)">{{ $t('more.copy') }}</button>
    </div>
  </div>
</template>

<style scoped>
.link { padding: 14px; border-radius: 16px; background: var(--tone-2); }
input { width: 100%; min-height: 44px; padding: 4px 12px; border: 1px solid var(--line); border-radius: 12px; background: var(--paper); }
</style>
