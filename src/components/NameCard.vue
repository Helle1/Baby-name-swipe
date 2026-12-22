<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BabyName } from '../domain/types'
import MobileCharm from './MobileCharm.vue'

const props = defineProps<{ name: BabyName }>()
const { locale } = useI18n()

const TONES = 6
const text = computed(() => props.name.texts[locale.value] ?? props.name.texts.de)
const style = computed(() => ({
  background: `var(--tone-${(props.name.id % TONES) + 1})`,
  // Long double names must still fit on one card.
  '--name-size': `${Math.min(3.6, 30 / Math.max(...props.name.name.split(/[-\s]/).map((part) => part.length)))}rem`,
}))
</script>

<template>
  <article class="card" :style="style">
    <MobileCharm class="charm" :index="Math.floor(name.id / TONES)" />
    <h2 lang="de">{{ name.name }}</h2>
    <p v-if="text?.meaning" class="meaning">{{ text.meaning }}</p>
    <p v-if="text?.origin" class="origin">{{ text.origin }}</p>
    <slot />
  </article>
</template>

<style scoped>
.card {
  position: relative; height: 100%; padding: 28px 22px; border-radius: 28px; box-shadow: var(--shadow);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center;
}
/* The hole for the string. */
.card::before {
  content: ''; position: absolute; top: 14px; width: 14px; height: 14px; border-radius: 50%; background: var(--sky);
}
.charm { width: 64px; height: 64px; }
h2 { font-size: var(--name-size); line-height: 1; overflow-wrap: anywhere; }
.meaning { font-size: 1.1rem; text-wrap: balance; }
.origin { color: var(--ink-soft); font-weight: 700; }
</style>
