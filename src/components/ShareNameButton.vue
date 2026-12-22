<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { nameSlug, nameUrl } from '../domain/links'
import type { BabyName } from '../domain/types'
import { coupleApi } from '../services/coupleApi'
import { appUrl, share, sharePageSlugs } from '../services/share'
import { useUiStore } from '../stores/ui'

const props = defineProps<{ name: BabyName }>()
const { t } = useI18n()
const ui = useUiStore()

// Loaded early: browsers allow sharing only right after the tap.
onMounted(sharePageSlugs)

async function shareName() {
  const slug = nameSlug(props.name.name)
  const url = (await sharePageSlugs()).has(slug) ? nameUrl(appUrl, slug) : appUrl
  try {
    const result = await share(t('name.shareText', { name: props.name.name }), url)
    if (result === 'cancelled') return
    if (result === 'copied') ui.showToast(t('common.copied'))
    coupleApi.trackEvent('name_shared')
  } catch {
    ui.showToast(t('errors.unknown'))
  }
}
</script>

<template>
  <button class="button compact" @click="shareName">{{ $t('name.share') }}</button>
</template>
