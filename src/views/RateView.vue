<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import NameCard from '../components/NameCard.vue'
import NameInfo from '../components/NameInfo.vue'
import SearchHeader from '../components/SearchHeader.vue'
import StarRating from '../components/StarRating.vue'
import type { BabyName, Stars } from '../domain/types'
import { useNamesStore } from '../stores/names'
import { useUiStore } from '../stores/ui'

const ADVANCE_MS = 350

const { t } = useI18n()
const names = useNamesStore()
const ui = useUiStore()

/** Fixed when the page opens, so names do not jump around while rating. */
const queue = ref<BabyName[]>([])
const index = ref(0)

function buildQueue() {
  const unrated = names.liked.filter((entry) => entry.stars === 0)
  const rated = names.liked.filter((entry) => entry.stars > 0)
  queue.value = [...unrated, ...rated].map((entry) => entry.name)
  index.value = 0
}
watch(() => [names.isReady, names.search?.id, names.gender], buildQueue, { immediate: true })

const current = computed(() => queue.value[index.value])
const stars = computed(() => (current.value && names.swipes.get(current.value.id)?.stars) ?? 0)
const isMatch = computed(() => names.liked.some((entry) => entry.match && entry.name.id === current.value?.id))

const step = (by: number) => { index.value = (index.value + by + queue.value.length) % queue.value.length }

function rate(value: Stars) {
  if (!current.value) return
  const wasUnrated = stars.value === 0
  names.rate(current.value.id, value)
  if (names.unratedCount === 0 && wasUnrated) ui.showToast(t('rate.allRated'))
  else if (wasUnrated) setTimeout(() => step(1), ADVANCE_MS)
}
function unlike() {
  if (!current.value) return
  names.unlike(current.value.id)
  queue.value = queue.value.filter((name) => name !== current.value)
  index.value = Math.min(index.value, Math.max(0, queue.value.length - 1))
}
</script>

<template>
  <main class="page">
    <SearchHeader />
    <template v-if="current">
      <p class="soft small">
        {{ $t('rate.progress', { index: index + 1, total: queue.length }) }}
        <template v-if="names.unratedCount">· {{ $t('rate.open', { count: names.unratedCount }) }}</template>
      </p>
      <div class="frame">
        <NameCard :key="current.id" :name="current">
          <b v-if="isMatch" class="badge">{{ $t('rate.matched') }}</b>
        </NameCard>
      </div>
      <StarRating :stars="stars" @rate="rate" />
      <p class="soft small center">{{ $t('rate.private') }}</p>
      <div class="row center">
        <button class="button compact" @click="step(-1)">{{ $t('rate.previous') }}</button>
        <button class="button compact" @click="unlike">{{ $t('rate.unlike') }}</button>
        <button class="button compact" @click="step(1)">{{ $t('rate.next') }}</button>
      </div>
      <div class="panel"><NameInfo :name="current" /></div>
    </template>
    <section v-else-if="names.isReady" class="panel stack">
      <h2>{{ $t('rate.emptyTitle') }}</h2>
      <p>{{ $t('rate.emptyText') }}</p>
      <RouterLink class="button primary" to="/swipe">{{ $t('nav.swipe') }}</RouterLink>
    </section>
  </main>
</template>

<style scoped>
.page { gap: 14px; }
.frame { min-height: 260px; display: grid; }
.badge { padding: 4px 14px; border-radius: 14px; background: var(--berry); color: var(--paper); }
.center { justify-content: center; text-align: center; }
</style>
