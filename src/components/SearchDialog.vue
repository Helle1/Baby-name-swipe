<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { createNameIndex, searchNames } from '../domain/nameSearch'
import type { BabyName } from '../domain/types'
import { useNamesStore } from '../stores/names'
import BaseDialog from './BaseDialog.vue'

const RESULT_LIMIT = 30

const emit = defineEmits<{ close: [] }>()
const { t, locale } = useI18n()
const names = useNamesStore()

const query = ref('')
const index = computed(() => createNameIndex(names.listNames))
const results = computed(() => searchNames(index.value, query.value, RESULT_LIMIT).map((name) => {
  const swipe = names.swipes.get(name.id)
  return { name, liked: swipe?.liked === true, stars: swipe?.stars ?? 0, note: describe(name, swipe?.liked, swipe?.stars) }
}))

function describe(name: BabyName, liked?: boolean | null, stars?: number | null): string {
  if (stars) return t('rate.stars', { count: stars })
  if (liked === false) return t('search.disliked')
  const text = name.texts[locale.value] ?? name.texts.de
  return text?.meaning || text?.origin || ''
}
</script>

<template>
  <BaseDialog :title="$t('search.title')" @close="emit('close')">
    <label class="field">
      {{ $t('search.label') }}
      <input v-model="query" type="search" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false" />
    </label>
    <ul v-if="results.length">
      <li v-for="{ name, liked, stars, note } in results" :key="name.id">
        <span class="text"><b>{{ name.name }}</b><span v-if="note" class="soft small">{{ note }}</span></span>
        <!-- A starred name can only be removed under "Rate", so a stray tap never costs stars. -->
        <button
          :aria-pressed="liked" :disabled="stars > 0" :aria-label="$t('search.like', { name: name.name })"
          @click="liked ? names.clear(name.id) : names.like(name.id)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z" /></svg>
        </button>
      </li>
    </ul>
    <p v-else class="soft" role="status">{{ query.trim() ? $t('search.empty') : $t('search.hint') }}</p>
    <template #footer><button class="button" @click="emit('close')">{{ $t('common.close') }}</button></template>
  </BaseDialog>
</template>

<style scoped>
ul { margin: 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; }
li + li { border-top: 1px solid var(--line); }
.text { display: grid; min-width: 0; overflow-wrap: anywhere; }
li button { flex: none; display: grid; place-content: center; width: 48px; height: 48px; border: 0; border-radius: 50%; background: var(--sky-deep); color: var(--berry); }
li button:disabled { opacity: 1; }
svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
[aria-pressed='true'] svg { fill: currentColor; }
</style>
