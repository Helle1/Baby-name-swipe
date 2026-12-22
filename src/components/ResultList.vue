<script setup lang="ts">
import { ref } from 'vue'
import type { RankedName } from '../domain/swipes'
import { useNamesStore } from '../stores/names'
import NameInfo from './NameInfo.vue'
import ShareNameButton from './ShareNameButton.vue'
import StarRating from './StarRating.vue'

defineProps<{ entries: RankedName[] }>()
const names = useNamesStore()
const openId = ref<number | null>(null)
const toggle = (id: number) => { openId.value = openId.value === id ? null : id }
</script>

<template>
  <ul>
    <li v-for="{ name, stars } in entries" :key="name.id">
      <button class="summary" :aria-expanded="openId === name.id" @click="toggle(name.id)">
        <span class="name" lang="de">{{ name.name }}</span>
        <span class="stars" :class="{ none: !stars }" role="img" :aria-label="stars ? $t('rate.stars', { count: stars }) : $t('results.noStars')">
          {{ stars ? '★'.repeat(stars) : '–' }}
        </span>
      </button>
      <div v-if="openId === name.id" class="details stack">
        <StarRating small :stars="stars" @rate="(value) => names.rate(name.id, value)" />
        <NameInfo :name="name" />
        <div class="row">
          <ShareNameButton :name="name" />
          <button class="button compact" @click="names.unlike(name.id)">{{ $t('rate.unlike') }}</button>
        </div>
      </div>
    </li>
  </ul>
</template>

<style scoped>
ul { list-style: none; margin: 0; padding: 0; }
li + li { border-top: 1px solid var(--line); }
.summary {
  display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; min-height: 52px;
  padding: 6px 0; border: 0; background: none; text-align: left;
}
.name { font: 600 1.25rem/1.2 var(--display); min-width: 0; overflow-wrap: anywhere; }
.stars { color: var(--sun); letter-spacing: 2px; white-space: nowrap; }
.stars.none { color: var(--ink-soft); }
.details { padding: 4px 0 16px; }
.details .stars { justify-content: flex-start; }
</style>
