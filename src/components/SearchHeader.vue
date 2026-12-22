<script setup lang="ts">
import { useCoupleStore } from '../stores/couple'
import GenderTabs from './GenderTabs.vue'

const couple = useCoupleStore()
</script>

<template>
  <header class="stack">
    <label v-if="couple.activeSearches.length > 1" class="switcher">
      <span class="soft small">{{ $t('more.children') }}</span>
      <select :value="couple.currentSearch?.id" @change="couple.selectedId = ($event.target as HTMLSelectElement).value">
        <option v-for="search in couple.activeSearches" :key="search.id" :value="search.id">{{ search.label }}</option>
      </select>
    </label>
    <h1 v-else>{{ couple.currentSearch?.label }}</h1>
    <GenderTabs />
  </header>
</template>

<style scoped>
h1 { font-size: 1.5rem; overflow-wrap: anywhere; }
.switcher { display: flex; align-items: center; gap: 10px; }
select {
  flex: 1; min-width: 0; min-height: 44px; padding: 4px 12px; border: 2px solid var(--line); border-radius: 14px;
  background: var(--paper); font: 600 1.15rem var(--display);
}
</style>
