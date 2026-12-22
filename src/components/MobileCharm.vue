<script setup lang="ts">
/** The little figure above a name. The same name always gets the same one. */
defineProps<{ index: number }>()

const CHARMS = [
  'M50 12 61 38l28 2-21 18 7 28-25-15-25 15 7-28-21-18 28-2z',
  'M64 12a40 40 0 1 0 22 62A34 34 0 0 1 64 12z',
  'M28 78a18 18 0 0 1-2-36 24 24 0 0 1 46-6 21 21 0 0 1 2 42z',
  'M50 86S14 64 14 38a18 18 0 0 1 36-6 18 18 0 0 1 36 6c0 26-36 48-36 48z',
  'M12 50c14-26 44-28 60-6l16-14v40L72 56C56 78 26 76 12 50z',
  'M50 10c24 0 32 22 32 38S68 78 50 78 18 64 18 48s8-38 32-38zm-6 68h12l4 12H40z',
]
</script>

<template>
  <svg viewBox="0 0 100 100" aria-hidden="true"><path :d="CHARMS[index % CHARMS.length]" /></svg>
</template>

<style scoped>
svg { fill: var(--sun); stroke: var(--sun); stroke-width: 6; stroke-linejoin: round; }
</style>
