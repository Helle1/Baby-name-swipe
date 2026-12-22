<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import FilterDialog from '../components/FilterDialog.vue'
import NameInfo from '../components/NameInfo.vue'
import SearchDialog from '../components/SearchDialog.vue'
import SearchHeader from '../components/SearchHeader.vue'
import ShareNameButton from '../components/ShareNameButton.vue'
import SwipeStage from '../components/SwipeStage.vue'
import { countActiveCriteria, NO_FILTER } from '../domain/nameFilter'
import { useNamesStore } from '../stores/names'

const names = useNamesStore()
const stage = useTemplateRef('stage')
const showInfo = ref(false)
const showFilter = ref(false)
const showSearch = ref(false)

const current = computed(() => names.upcoming[0])
const activeCriteria = computed(() => countActiveCriteria(names.filter))
/** The server has names for this list, but they could not be loaded. */
const isMissingOffline = ref(false)

watch(() => current.value?.id, () => (showInfo.value = false))

function onKey(event: KeyboardEvent) {
  if (document.querySelector('dialog[open]') || (event.target as HTMLElement).closest('input, select')) return
  if (event.key === 'ArrowRight') stage.value?.decide(true)
  if (event.key === 'ArrowLeft') stage.value?.decide(false)
}
async function retry() {
  if (!names.search) return
  try {
    await names.loadNames(names.search)
    isMissingOffline.value = false
  } catch {
    isMissingOffline.value = true
  }
}
watch(() => names.isReady && names.deck.length === 0, (isEmpty) => { if (isEmpty) void retry() }, { immediate: true })
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <main class="page">
    <SearchHeader>
      <div v-if="names.deck.length" class="tools">
        <button class="button compact" :aria-label="$t('search.title')" @click="showSearch = true">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
        </button>
        <button class="button compact" :class="{ primary: activeCriteria }" @click="showFilter = true">
          {{ activeCriteria ? $t('filter.openActive', { count: activeCriteria }) : $t('filter.open') }}
        </button>
      </div>
    </SearchHeader>
    <p v-if="!names.isReady" class="soft" role="status">{{ $t('common.loading') }}</p>

    <template v-else-if="current">
      <SwipeStage
        ref="stage" :name="current" :next="names.upcoming[1]"
        @decide="(liked) => current && names.decide(current.id, liked)"
      />
      <div class="actions">
        <button class="round nope" :aria-label="$t('swipe.nope')" @click="stage?.decide(false)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <button class="round undo" :disabled="!names.canUndo" :aria-label="$t('swipe.undo')" @click="names.undo()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3" /></svg>
        </button>
        <button class="round like" :aria-label="$t('swipe.like')" @click="stage?.decide(true)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z" /></svg>
        </button>
      </div>
      <div class="row footer">
        <button class="button compact" :aria-expanded="showInfo" @click="showInfo = !showInfo">{{ $t('swipe.info') }}</button>
        <ShareNameButton :name="current" />
      </div>
      <div v-if="showInfo" class="panel"><NameInfo :name="current" /></div>
      <p class="soft small progress">
        {{ $t('swipe.progress', { done: $n(names.decidedCount), total: $n(names.visibleDeck.length) }) }}
      </p>
    </template>

    <section v-else class="panel stack">
      <template v-if="names.deck.length && activeCriteria">
        <h2>{{ $t('filter.doneTitle') }}</h2>
        <p>{{ names.visibleDeck.length ? $t('filter.doneText', { total: $n(names.visibleDeck.length) }) : $t('filter.noneText') }}</p>
        <button class="button primary" @click="showFilter = true">{{ $t('filter.change') }}</button>
        <button class="button" @click="names.setFilter(NO_FILTER)">{{ $t('filter.reset') }}</button>
      </template>
      <template v-else-if="names.deck.length">
        <h2>{{ $t('swipe.doneTitle') }}</h2>
        <p>{{ $t('swipe.doneText') }}</p>
        <RouterLink class="button primary" to="/rate">{{ $t('nav.rate') }}</RouterLink>
      </template>
      <template v-else-if="isMissingOffline">
        <h2>{{ $t('swipe.offlineTitle') }}</h2>
        <p>{{ $t('swipe.offlineText') }}</p>
        <button class="button" @click="retry">{{ $t('common.retry') }}</button>
      </template>
      <template v-else>
        <h2>{{ $t('swipe.emptyTitle') }}</h2>
        <p>{{ $t('swipe.emptyText') }}</p>
      </template>
    </section>
    <SearchDialog v-if="showSearch" @close="showSearch = false" />
    <FilterDialog v-if="showFilter" @close="showFilter = false" />
  </main>
</template>

<style scoped>
.page { overflow-x: clip; gap: 16px; }
.tools { flex: none; display: flex; gap: 8px; }
.tools svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; }
.actions { display: flex; justify-content: center; align-items: center; gap: 22px; }
.round { display: grid; place-content: center; width: 72px; height: 72px; border: 0; border-radius: 50%; background: var(--paper); box-shadow: var(--shadow); }
.round svg { width: 34px; height: 34px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.like { color: var(--berry); }
.like svg { fill: currentColor; }
.nope { color: var(--slate); }
.undo { width: 52px; height: 52px; color: var(--ink-soft); }
.undo svg { width: 26px; height: 26px; }
.footer { justify-content: center; }
.progress { text-align: center; }
</style>
