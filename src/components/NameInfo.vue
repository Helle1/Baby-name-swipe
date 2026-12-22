<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NAME_STYLES } from '../domain/nameStyles'
import type { BabyName } from '../domain/types'

const props = defineProps<{ name: BabyName }>()
const { locale, n, t } = useI18n()

/** Falls back to German, the only language every list has so far. */
const text = computed(() => props.name.texts[locale.value] ?? props.name.texts.de)
const styles = computed(() =>
  NAME_STYLES.filter((style) => props.name.styles?.includes(style)).map((style) => t(`styles.${style}`)).join(', '))
</script>

<template>
  <div class="info small">
    <p v-if="text?.meaning"><b>{{ $t('name.meaning') }}:</b> {{ text.meaning }}</p>
    <p v-if="text?.origin"><b>{{ $t('name.origin') }}:</b> {{ text.origin }}</p>
    <p v-if="styles"><b>{{ $t('name.styles') }}:</b> {{ styles }}</p>
    <p v-if="!text">{{ $t('name.noInfo') }}</p>
    <p v-if="name.variants.length"><b>{{ $t('name.variants') }}:</b> {{ name.variants.join(', ') }}</p>
    <p v-if="name.count">{{ $t('name.count', { count: n(name.count) }) }}</p>
  </div>
</template>

<style scoped>
.info { display: grid; gap: 6px; overflow-wrap: anywhere; }
</style>
