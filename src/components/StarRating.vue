<script setup lang="ts">
import type { Stars } from '../domain/types'

defineProps<{ stars: number; small?: boolean }>()
defineEmits<{ rate: [stars: Stars] }>()
const VALUES: Stars[] = [1, 2, 3, 4, 5]
</script>

<template>
  <div class="stars" :class="{ small }">
    <button
      v-for="value in VALUES" :key="value" :class="{ filled: value <= stars }" :aria-pressed="value === stars"
      :aria-label="$t('rate.stars', { count: value })" @click="$emit('rate', value)"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z" /></svg>
    </button>
  </div>
</template>

<style scoped>
.stars { display: flex; justify-content: center; }
button { flex: 0 1 60px; height: 56px; padding: 4px; border: 0; background: none; }
svg { width: 100%; height: 100%; fill: none; stroke: var(--ink-soft); stroke-width: 1.4; stroke-linejoin: round; }
.filled svg { fill: var(--sun); stroke: var(--sun); }
.small button { flex-basis: 36px; height: 44px; padding: 6px 3px; }
</style>
